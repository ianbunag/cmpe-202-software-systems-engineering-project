import assert from 'node:assert/strict';
import {test} from 'node:test';
import {validateListingInput} from '../utils/listing-input.js';

export function listingValues(overrides = {}) {
    return {
        name: 'Quiet cabin', description: 'A peaceful home.', amenities: 'Wi-Fi',
        street_address: '123 Main Street', city: 'San Jose', state: 'CA', zip_code: '95112',
        latitude: null, longitude: null, place_id: null,
        phone_number: '+1 (408) 555-0123', email: null,
        check_in_time: '15:00:00', check_out_time: '11:00:00',
        operating_hours_start: null, operating_hours_end: null,
        cost_cents: 12599, max_guests: 4,
        ...overrides,
    };
}

test('accepts complete listing data and only whitelists database columns', () => {
    const {listing, errors} = validateListingInput(JSON.stringify(listingValues({
        name: '  Cabin  ', host_id: 999, approved_on: '2026-01-01', deleted_on: '2026-01-02',
    })));
    assert.deepEqual(errors, {});
    assert.equal(listing.name, 'Cabin');
    assert.equal(listing.host_id, undefined);
    assert.equal(listing.approved_on, undefined);
    assert.equal(listing.deleted_on, undefined);
});

test('rejects malformed, missing, and non-object listing data', () => {
    for (const value of [undefined, '', '{}bad', 'null', '[]', 'true', '"text"', ['{}', '{}']]) {
        assert.ok(validateListingInput(value).errors._form);
    }
});

test('rejects missing, whitespace-only, and wrongly typed required strings', () => {
    for (const field of ['name', 'description', 'street_address', 'city', 'state', 'zip_code', 'phone_number']) {
        for (const value of [null, '   ', 1, {}, []]) {
            assert.ok(validateListingInput(JSON.stringify(listingValues({[field]: value}))).errors[field]);
        }
    }
});

test('checks VARCHAR character limits and TEXT UTF-8 bytes', () => {
    for (const [field, length] of [['name', 200], ['street_address', 250], ['city', 100], ['state', 100], ['place_id', 255]]) {
        assert.ok(validateListingInput(JSON.stringify(listingValues({[field]: 'x'.repeat(length + 1)}))).errors[field]);
    }
    for (const field of ['description', 'amenities']) {
        assert.equal(validateListingInput(JSON.stringify(listingValues({[field]: 'x'.repeat(65535)}))).errors[field], undefined);
        assert.ok(validateListingInput(JSON.stringify(listingValues({[field]: '🏡'.repeat(16384)}))).errors[field]);
    }
});

test('requires safe integer costs and positive unsigned guest counts', () => {
    for (const cost_cents of [-1, 1.5, '100', null, Number.MAX_SAFE_INTEGER + 1]) {
        assert.ok(validateListingInput(JSON.stringify(listingValues({cost_cents}))).errors.cost_cents);
    }
    for (const max_guests of [-1, 0, 1.5, '4', 4294967296]) {
        assert.ok(validateListingInput(JSON.stringify(listingValues({max_guests}))).errors.max_guests);
    }
    assert.deepEqual(validateListingInput(JSON.stringify(listingValues({cost_cents: 0}))).errors, {});
});

test('validates phone, optional email, and ZIP formats', () => {
    for (const [field, value] of [['phone_number', 'call me'], ['email', 'invalid'], ['zip_code', '9511']]) {
        assert.ok(validateListingInput(JSON.stringify(listingValues({[field]: value}))).errors[field]);
    }
    assert.deepEqual(validateListingInput(JSON.stringify(listingValues({email: 'host@example.com', zip_code: '95112-1234'}))).errors, {});
});

test('validates local times and operating pairs without rejecting overnight stays', () => {
    assert.deepEqual(validateListingInput(JSON.stringify(listingValues())).errors, {});
    for (const check_in_time of ['24:00:00', '12:60:00', 1500, null]) {
        assert.ok(validateListingInput(JSON.stringify(listingValues({check_in_time}))).errors.check_in_time);
    }
    assert.ok(validateListingInput(JSON.stringify(listingValues({operating_hours_start: '09:00'}))).errors.operating_hours_end);
    assert.ok(validateListingInput(JSON.stringify(listingValues({operating_hours_start: '17:00', operating_hours_end: '09:00'}))).errors.operating_hours_end);
    assert.equal(validateListingInput(JSON.stringify(listingValues({check_in_time: '15:00'}))).listing.check_in_time, '15:00:00');
});

test('checks coordinate pairs, bounds, and decimal precision', () => {
    assert.ok(validateListingInput(JSON.stringify(listingValues({latitude: 91, longitude: 0}))).errors.latitude);
    assert.ok(validateListingInput(JSON.stringify(listingValues({latitude: 37.3}))).errors.latitude);
    assert.ok(validateListingInput(JSON.stringify(listingValues({latitude: '37', longitude: 0}))).errors.latitude);
    const {listing, errors} = validateListingInput(JSON.stringify(listingValues({latitude: 37.123456789, longitude: -121.9})));
    assert.deepEqual(errors, {});
    assert.equal(listing.latitude, 37.123457);
});

test('checks photo bytes against MIME type and maps positive display order', () => {
    const jpeg = {originalname: 'home.jpg', mimetype: 'image/jpeg', buffer: Buffer.from('ffd8ffe000ffd9', 'hex')};
    const input = JSON.stringify(listingValues());
    const valid = validateListingInput(input, [jpeg]);
    assert.deepEqual(valid.errors, {});
    assert.equal(valid.photos[0].display_order, 1);
    assert.equal(valid.photos[0].photo_data, jpeg.buffer);
    for (const change of [
        {buffer: Buffer.from('not an image')}, {buffer: Buffer.alloc(0)},
        {buffer: Buffer.alloc(5 * 1024 * 1024 + 1)}, {mimetype: 'image/png'}, {originalname: 'a'.repeat(256)},
    ]) assert.ok(validateListingInput(input, [{...jpeg, ...change}]).errors.photos);
    assert.ok(validateListingInput(input, Array.from({length: 11}, () => jpeg)).errors.photos);
});
