import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createListingValues} from '../src/pages/listings/listing-form.js';
import {submitListing} from '../src/pages/listings/submit-listing.js';

function values(overrides = {}) {
    return {
        ...createListingValues(), name: 'Cabin', description: 'A peaceful retreat.', cost: '99.99',
        max_guests: '4', street_address: '123 Main St', city: 'San Jose', state: 'CA', zip_code: '95112',
        phone_number: '4085550123', check_in_time: '15:00', check_out_time: '11:00', ...overrides,
    };
}

test('posts normalized listing data and real files as multipart without overriding the content type', async () => {
    const photo = new File([new Uint8Array([255, 216, 255, 217])], 'cabin.jpg', {type: 'image/jpeg'});
    const id = await submitListing(values({photos: [photo]}), async (url, options) => {
        assert.equal(url, '/host/listings');
        assert.equal(options.method, 'POST');
        assert.equal(options.headers, undefined);
        assert.ok(options.body instanceof FormData);
        const listing = JSON.parse(options.body.get('listing'));
        assert.equal(listing.cost_cents, 9999);
        assert.equal(listing.host_id, undefined);
        assert.equal(options.body.getAll('photos')[0].name, 'cabin.jpg');
        return Response.json({success: true, listingId: '123'}, {status: 201});
    });
    assert.equal(id, '123');
});

test('invalid frontend values never send a POST request', async () => {
    let sent = false;
    await assert.rejects(submitListing(values({max_guests: '0'}), async () => {sent = true;}));
    assert.equal(sent, false);
});

test('server errors preserve field messages and map cost_cents to the cost input', async () => {
    await assert.rejects(submitListing(values(), async () => Response.json({
        success: false, message: 'Invalid listing', errors: {cost_cents: 'Invalid price', photos: 'Invalid photo'},
    }, {status: 400})), (error) => {
        assert.equal(error.message, 'Invalid listing');
        assert.equal(error.fieldErrors.cost, 'Invalid price');
        assert.equal(error.fieldErrors.photos, 'Invalid photo');
        return true;
    });
});

test('network failures and non-JSON server errors do not produce a destination ID', async () => {
    await assert.rejects(submitListing(values(), async () => {throw new Error('Network unavailable');}), /Network unavailable/);
    await assert.rejects(submitListing(values(), async () => new Response('Gateway failure', {status: 502})), /could not be saved/);
});

test('only successful responses with a valid listing ID can redirect', async () => {
    for (const listingId of [undefined, 0, -1, '../login', '18446744073709551616']) {
        await assert.rejects(submitListing(values(), async () => Response.json({success: true, listingId}, {status: 201})), /valid listing ID/);
    }
    await assert.rejects(submitListing(values(), async () => Response.json({success: true, listingId: '123'}, {status: 500})));
});
