import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {
    buildListingInput, costToCents, createListingValues, FIELD_LIMITS,
    PHOTO_LIMITS, validateListing,
} from '../src/pages/listings/listing-form.js';
import {googlePlaceToAddress} from '../src/pages/listings/google-place-address.js';

function validValues(overrides = {}) {
    return {
        ...createListingValues(),
        name: 'Mountain cabin', description: 'A quiet place to stay.', cost: '125.99', max_guests: '4',
        street_address: '123 Main Street', city: 'San Jose', state: 'CA', zip_code: '95112',
        phone_number: '+1 (408) 555-0123', check_in_time: '15:00', check_out_time: '11:00',
        ...overrides,
    };
}

test('empty forms flag every required field without rejecting optional fields', () => {
    const errors = validateListing(createListingValues());
    assert.equal(Object.keys(errors).length, 11);
    for (const field of ['email', 'amenities', 'photos', 'operating_hours_start', 'operating_hours_end']) {
        assert.equal(errors[field], undefined);
    }
});

test('accepts complete details and overnight check-in/check-out hours', () => {
    assert.deepEqual(validateListing(validValues()), {});
    assert.deepEqual(validateListing(validValues({check_in_time: '11:00', check_out_time: '11:00'})), {});
});

test('rejects whitespace-only required fields', () => {
    for (const field of ['name', 'description', 'street_address', 'city', 'state', 'zip_code', 'phone_number']) {
        assert.ok(validateListing(validValues({[field]: '   '}))[field]);
    }
});

test('enforces VARCHAR lengths and MySQL TEXT byte limits', () => {
    for (const field of ['name', 'street_address', 'city', 'state', 'place_id']) {
        assert.ok(validateListing(validValues({[field]: 'a'.repeat(FIELD_LIMITS[field] + 1)}))[field]);
    }
    for (const field of ['description', 'amenities']) {
        assert.equal(validateListing(validValues({[field]: 'a'.repeat(65535)}))[field], undefined);
        assert.ok(validateListing(validValues({[field]: 'a'.repeat(65536)}))[field]);
        assert.ok(validateListing(validValues({[field]: '🏡'.repeat(16384)}))[field]);
    }
});

test('money conversion preserves exact cents and handles zero', () => {
    assert.equal(costToCents('19.99'), 1999);
    assert.equal(costToCents('0.29'), 29);
    assert.equal(costToCents('1.5'), 150);
    assert.equal(costToCents('0'), 0);
    assert.equal(costToCents('90071992547409.91'), Number.MAX_SAFE_INTEGER);
});

test('rejects negative, exponent, overprecision, and unsafe monetary values', () => {
    for (const cost of ['-1', '1e3', '1.001', 'Infinity', 'NaN', '90071992547409.92', '1,000']) {
        assert.equal(costToCents(cost), null);
        assert.ok(validateListing(validValues({cost})).cost);
    }
});

test('capacity is a positive unsigned integer', () => {
    for (const max_guests of ['0', '-1', '1.5', '1e2', '4294967296']) {
        assert.ok(validateListing(validValues({max_guests})).max_guests);
    }
    assert.equal(validateListing(validValues({max_guests: '4294967295'})).max_guests, undefined);
});

test('validates contact phone, optional email, and US ZIP codes', () => {
    assert.ok(validateListing(validValues({phone_number: 'call me'})).phone_number);
    assert.ok(validateListing(validValues({phone_number: '+1234567890123456'})).phone_number);
    assert.ok(validateListing(validValues({email: 'not-an-email'})).email);
    assert.ok(validateListing(validValues({email: `${'a'.repeat(250)}@test.com`})).email);
    assert.equal(validateListing(validValues({email: 'host@example.com'})).email, undefined);
    for (const zip_code of ['95112', '95112-1234', '00123']) {
        assert.equal(validateListing(validValues({zip_code})).zip_code, undefined);
    }
    assert.ok(validateListing(validValues({zip_code: '9511'})).zip_code);
});

test('requires both operating hours and rejects reversed or equal windows', () => {
    assert.ok(validateListing(validValues({operating_hours_start: '09:00'})).operating_hours_end);
    assert.ok(validateListing(validValues({operating_hours_end: '17:00'})).operating_hours_start);
    for (const operating_hours_end of ['09:00', '08:00']) {
        assert.ok(validateListing(validValues({operating_hours_start: '09:00', operating_hours_end})).operating_hours_end);
    }
    assert.deepEqual(validateListing(validValues({operating_hours_start: '09:00', operating_hours_end: '17:00'})), {});
});

test('rejects invalid times and accepts midnight', () => {
    for (const check_in_time of ['24:00', '12:60', '9:00', '12:30:15']) {
        assert.ok(validateListing(validValues({check_in_time})).check_in_time);
    }
    assert.equal(validateListing(validValues({check_in_time: '00:00'})).check_in_time, undefined);
});

test('validates photo formats, size, filename, and count', () => {
    const photo = {name: 'home.jpg', type: 'image/jpeg', size: 100};
    assert.equal(validateListing(validValues({photos: [photo]})).photos, undefined);
    for (const change of [
        {type: 'text/plain'}, {size: 0}, {size: PHOTO_LIMITS.size + 1}, {name: 'a'.repeat(256)},
    ]) assert.ok(validateListing(validValues({photos: [{...photo, ...change}]})).photos);
    assert.ok(validateListing(validValues({photos: Array.from({length: 11}, () => photo)})).photos);
});

test('validates optional coordinate pairs and geographical ranges', () => {
    assert.equal(validateListing(validValues({latitude: 90, longitude: -180})).latitude, undefined);
    for (const latitude of [91, NaN, Infinity, '37.3']) {
        assert.ok(validateListing(validValues({latitude, longitude: -121.9})).latitude);
    }
    assert.ok(validateListing(validValues({latitude: 37.3})).latitude);
    assert.ok(validateListing(validValues({latitude: 37.3, longitude: -181})).longitude);
});

test('builds SQL-compatible fields and photo metadata without accepting host identity', () => {
    const photo = {name: 'home.jpg', type: 'image/jpeg', size: 100};
    const {listing, photos} = buildListingInput(validValues({
        name: '  Cabin  ', latitude: 37.123456789, longitude: -121.987654321,
        photos: [photo], host_id: 999, approved_on: '2026-01-01',
    }));
    assert.equal(listing.name, 'Cabin');
    assert.equal(listing.cost_cents, 12599);
    assert.equal(listing.max_guests, 4);
    assert.equal(listing.latitude, 37.123457);
    assert.equal(listing.longitude, -121.987654);
    assert.equal(listing.email, null);
    assert.equal(listing.amenities, null);
    assert.equal(listing.operating_hours_start, null);
    assert.equal(listing.check_in_time, '15:00:00');
    assert.equal(listing.host_id, undefined);
    assert.equal(listing.approved_on, undefined);
    assert.deepEqual(photos, [{file: photo, original_filename: 'home.jpg', mime_type: 'image/jpeg', display_order: 1}]);
    assert.throws(() => buildListingInput(createListingValues()));
});

test('all serialized listing columns and frontend VARCHAR limits match the schema', () => {
    const schema = readFileSync(new URL('../../backend/migrations/20261031030412_create_listing_table.js', import.meta.url), 'utf8');
    const {listing} = buildListingInput(validValues());
    for (const column of Object.keys(listing)) assert.match(schema, new RegExp(`\\b${column}\\s+`));
    for (const [column, limit] of Object.entries(FIELD_LIMITS)) {
        const type = ['description', 'amenities'].includes(column) ? 'TEXT' : `VARCHAR\\(${limit}\\)`;
        assert.match(schema, new RegExp(`\\b${column}\\s+${type}`));
    }
});

test('maps modern Google address components, ZIP+4, Place ID, and coordinates', () => {
    const part = (type, longText, shortText = longText) => ({types: [type], longText, shortText});
    const address = googlePlaceToAddress({
        id: 'google-place-id',
        addressComponents: [
            part('route', 'Main Street'), part('street_number', '123'), part('locality', 'San Jose'),
            part('administrative_area_level_1', 'California', 'CA'), part('postal_code', '95112'),
            part('postal_code_suffix', '1234'),
        ],
        location: {lat: () => 37.123456789, lng: () => -121.987654321},
    });
    assert.deepEqual(address, {
        street_address: '123 Main Street', city: 'San Jose', state: 'CA', zip_code: '95112-1234',
        latitude: 37.123457, longitude: -121.987654, place_id: 'google-place-id',
    });
});

test('maps legacy Google address shapes and locality fallbacks', () => {
    const address = googlePlaceToAddress({
        place_id: 'legacy-id',
        address_components: [
            {types: ['postal_town'], long_name: 'Small Town'},
            {types: ['administrative_area_level_1'], short_name: 'CA'},
        ],
        geometry: {location: {lat: 37.3, lng: -121.9}},
    });
    assert.equal(address.city, 'Small Town');
    assert.equal(address.state, 'CA');
    assert.equal(address.place_id, 'legacy-id');
    assert.equal(address.latitude, 37.3);
    assert.equal(address.street_address, '');
    assert.deepEqual(googlePlaceToAddress({}), {
        street_address: '', city: '', state: '', zip_code: '', latitude: null, longitude: null, place_id: '',
    });
});
