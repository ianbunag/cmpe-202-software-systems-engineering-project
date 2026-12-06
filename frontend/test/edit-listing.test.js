import assert from 'node:assert/strict';
import {test} from 'node:test';
import {listingToFormValues, loadListingForEdit} from '../src/pages/listings/edit-listing.js';
import {buildListingInput, createListingValues, validateListing} from '../src/pages/listings/listing-form.js';
import {submitListing} from '../src/pages/listings/submit-listing.js';

const LISTING = {
    name: 'Cabin', description: 'A quiet place', amenities: null, street_address: '123 Main St',
    city: 'San Jose', state: 'CA', zip_code: '95112', phone_number: '4085550100', email: null,
    cost_cents: '12599', max_guests: 4, latitude: '37.123456', longitude: '-121.123456', place_id: 'place-id',
    check_in_time: '15:00:00', check_out_time: '11:00:00', operating_hours_start: null, operating_hours_end: null,
};

test('prefills every create-form field and round-trips exact cents, coordinates, optional fields and photos', () => {
    const photo = new File(['photo'], 'home.jpg', {type: 'image/jpeg'});
    const values = listingToFormValues(LISTING, [photo]);
    assert.deepEqual(Object.keys(values).sort(), Object.keys(createListingValues()).sort());
    assert.deepEqual(validateListing(values), {});
    assert.equal(values.cost, '125.99');
    assert.equal(values.latitude, 37.123456);
    assert.equal(values.place_id, 'place-id');
    assert.equal(values.amenities, '');
    assert.equal(values.email, '');
    assert.equal(values.check_in_time, '15:00');
    assert.equal(values.operating_hours_start, '');
    assert.equal(values.photos[0], photo);
    assert.equal(buildListingInput(values).listing.cost_cents, 12599);
    assert.equal(listingToFormValues({...LISTING, cost_cents: '9007199254740991'}).cost, '90071992547409.91');
    assert.equal(listingToFormValues({...LISTING, cost_cents: 0}).cost, '0.00');
});

test('loads owner edit data first and downloads stored photos with original filename and type', async () => {
    const calls = [];
    const values = await loadListingForEdit('123', async (path) => {
        calls.push(path);
        if (path.endsWith('/edit')) return Response.json({success: true, listing: LISTING, availability: [], photos: [
            {photo_id: 7, original_filename: 'cabin.jpg', mime_type: 'image/jpeg', url: '/host/listings/123/photos/7'},
        ]});
        return new Response(new Uint8Array([255, 216, 255, 217]));
    });
    assert.deepEqual(calls, ['/host/listings/123/edit', '/host/listings/123/photos/7']);
    assert.equal(values.photos[0].name, 'cabin.jpg');
    assert.equal(values.photos[0].type, 'image/jpeg');
    assert.equal(values.photos[0].size, 4);
});

test('prefilled SQL times with seconds are preserved instead of silently truncated on save', () => {
    const values = listingToFormValues({...LISTING, check_in_time: '15:00:30', operating_hours_start: '09:00:30', operating_hours_end: '09:01:00'});
    assert.equal(values.check_in_time, '15:00:30');
    assert.equal(values.operating_hours_end, '09:01');
    assert.deepEqual(validateListing(values), {});
    assert.equal(buildListingInput(values).listing.check_in_time, '15:00:30');
    assert.ok(validateListing({...values, operating_hours_end: '09:00'}).operating_hours_end);
});

test('invalid ids, 403 and 404 never proceed to photo requests', async () => {
    await assert.rejects(loadListingForEdit('../login', () => assert.fail('must not fetch')), {status: 404});
    for (const status of [403, 404]) {
        let count = 0;
        await assert.rejects(loadListingForEdit('123', async () => {
            count++;
            return Response.json({message: 'Denied', code: 'LISTING_NOT_OWNED'}, {status});
        }), {status, code: 'LISTING_NOT_OWNED'});
        assert.equal(count, 1);
    }
});

test('photo failure prevents showing an incomplete editable form and rejects unsafe photo URLs', async () => {
    for (const url of ['/host/listings/123/photos/7', 'https://example.com/private', '/host/listings/999/photos/7']) {
        await assert.rejects(loadListingForEdit('123', async (path) => {
            if (path.endsWith('/edit')) return Response.json({success: true, listing: LISTING, availability: [], photos: [
                {photo_id: 7, original_filename: 'home.jpg', mime_type: 'image/jpeg', url},
            ]});
            return new Response('', {status: 500});
        }));
    }
});

test('edit sends validated multipart PUT while create-as-new sends a separate POST', async () => {
    const values = listingToFormValues(LISTING, [new File(['image'], 'home.jpg', {type: 'image/jpeg'})]);
    const seen = [];
    const request = async (path, options) => {
        seen.push([path, options.method]);
        assert.equal(options.headers, undefined);
        assert.equal(options.body.getAll('photos').length, 1);
        assert.equal(JSON.parse(options.body.get('listing')).place_id, 'place-id');
        return Response.json({success: true, listingId: options.method === 'PUT' ? '123' : '456'});
    };
    assert.equal(await submitListing(values, request, {listingId: '123'}), '123');
    assert.equal(await submitListing(values, request), '456');
    assert.deepEqual(seen, [['/host/listings/123', 'PUT'], ['/host/listings', 'POST']]);
});

test('invalid edit values and ids never submit; forbidden saves retain status/code for redirect', async () => {
    const values = listingToFormValues(LISTING);
    await assert.rejects(submitListing({...values, name: ''}, () => assert.fail('must not fetch'), {listingId: '123'}));
    await assert.rejects(submitListing(values, () => assert.fail('must not fetch'), {listingId: '../other'}));
    await assert.rejects(submitListing(values, async () => Response.json({success: false, code: 'LISTING_NOT_OWNED'}, {status: 403}), {listingId: '123'}), {status: 403, code: 'LISTING_NOT_OWNED'});
});
