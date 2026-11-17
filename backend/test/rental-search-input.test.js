import assert from 'node:assert/strict';
import {test} from 'node:test';
import {MAX_STAY_NIGHTS, validateRentalSearch, validateRentalStay} from '../utils/rental-search-input.js';

const TODAY = new Date('2026-11-01T12:00:00Z');

function validate(overrides = {}) {
    return validateRentalSearch({checkInDate: '2026-11-10', nights: '3', guests: '2', ...overrides}, TODAY);
}

test('accepts a minimal search and derives the check-out date', () => {
    const {search, errors} = validate();
    assert.deepEqual(errors, {});
    assert.deepEqual(search, {
        checkInDate: '2026-11-10', checkOutDate: '2026-11-13', checkInTime: null, nights: 3, guests: 2,
        availableOnly: true, city: null, state: null, zipCode: null,
    });
});

test('treats a details request without parameters as having no stay', () => {
    assert.deepEqual(validateRentalStay({}, TODAY), {stay: null, errors: {}});
});

test('applies search rules to a details stay and rejects location filters', () => {
    const stay = {checkInDate: '2026-11-10', nights: '3', guests: '2'};
    const valid = validateRentalStay(stay, TODAY);
    assert.deepEqual(valid.errors, {});
    assert.equal(valid.stay.checkOutDate, '2026-11-13');

    assert.ok(validateRentalStay({...stay, nights: '15'}, TODAY).errors.nights);
    assert.ok(validateRentalStay({checkInDate: '2026-11-10'}, TODAY).errors.guests);
    assert.ok(validateRentalStay({...stay, zipCode: '95113'}, TODAY).errors.zipCode);
    assert.ok(validateRentalStay({...stay, availableOnly: 'true'}, TODAY).errors.availableOnly);
});

test('accepts every optional filter', () => {
    const {search, errors} = validate({checkInTime: '15:30', availableOnly: 'false', city: ' San Jose ', state: 'CA', zipCode: '95113-1234'});
    assert.deepEqual(errors, {});
    assert.equal(search.checkInTime, '15:30:00');
    assert.equal(search.availableOnly, false);
    assert.equal(search.city, 'San Jose');
    assert.equal(search.zipCode, '95113-1234');
});

test('requires check-in date, nights, and guests', () => {
    const {errors} = validateRentalSearch({}, TODAY);
    assert.deepEqual(Object.keys(errors).sort(), ['checkInDate', 'guests', 'nights']);
});

test(`enforces a maximum stay of ${MAX_STAY_NIGHTS} nights`, () => {
    assert.deepEqual(validate({nights: String(MAX_STAY_NIGHTS)}).errors, {});
    for (const nights of [String(MAX_STAY_NIGHTS + 1), '0', '-1', '2.5', 'ten', '1e1']) {
        assert.ok(validate({nights}).errors.nights, `expected ${nights} to be rejected`);
    }
});

test('rejects invalid, impossible, past, and far-future dates', () => {
    for (const checkInDate of ['11/10/2026', '2026-02-30', '2026-13-01', '2026-10-30', '2027-11-02']) {
        assert.ok(validate({checkInDate}).errors.checkInDate, `expected ${checkInDate} to be rejected`);
    }
    // One day of slack covers customers whose local date is behind UTC.
    assert.deepEqual(validate({checkInDate: '2026-10-31'}).errors, {});
});

test('validates guest counts, times, booleans, and location fields', () => {
    assert.ok(validate({guests: '0'}).errors.guests);
    assert.ok(validate({guests: '51'}).errors.guests);
    assert.ok(validate({checkInTime: '25:00'}).errors.checkInTime);
    assert.ok(validate({availableOnly: 'yes'}).errors.availableOnly);
    assert.ok(validate({city: 'x'.repeat(101)}).errors.city);
    assert.ok(validate({zipCode: '9511'}).errors.zipCode);
    assert.ok(validate({zipCode: '95%'}).errors.zipCode);
});

test('rejects unknown and repeated parameters', () => {
    assert.ok(validate({host_id: '1'}).errors.host_id);
    assert.ok(validate({guests: ['1', '2']}).errors.guests);
});
