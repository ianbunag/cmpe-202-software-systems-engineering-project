import assert from 'node:assert/strict';
import {test} from 'node:test';
import {availabilityErrorField, availabilityToFormValues, availabilityWindowCount, createAvailabilityWindow, toAvailabilityInput, validateAvailability} from '../src/pages/listings/listing-availability.js';
import {listingToFormValues, loadListingForEdit} from '../src/pages/listings/edit-listing.js';
import {submitListing} from '../src/pages/listings/submit-listing.js';
import {createListingValues, validateListing} from '../src/pages/listings/listing-form.js';
import {validateAvailability as validateBackend} from '../../backend/utils/listing-availability.js';

const weekly = (change = {}) => ({...createAvailabilityWindow(), start_time: '09:00', end_time: '17:00', ...change});

test('malformed or oversized calendars are invalid, while empty explicitly means closed', () => {
    for (const rows of [null, {}, [null], Array(201).fill(weekly())]) assert.ok(Object.keys(validateAvailability(rows)).length);
    assert.deepEqual(validateAvailability([]), {});
    assert.ok(validateListing({...createListingValues(), availability: null}).availability);
});

test('new rows start incomplete; frontend and backend agree on invalid dates, periods, overlaps and valid targets', () => {
    assert.ok(validateAvailability([createAvailabilityWindow()])['availability.0.start_time']);
    for (const rows of [[], [weekly()], [weekly({schedule_type: 'date_override', day_of_week: '', availability_date: '2028-02-29'})],
        [weekly({end_time: '09:00'})], [weekly({end_time: '24:00'})], [weekly({days_of_week: ['8']})],
        [weekly({schedule_type: 'date_override', availability_date: '2026-02-30'})], [weekly(), weekly()],
        [weekly(), weekly({is_available: false})], [weekly({start_time: '09:00:01', end_time: '09:00:02'})]]) {
        assert.equal(Object.keys(validateAvailability(rows)).length === 0, Object.keys(validateBackend(toAvailabilityInput(rows)).errors).length === 0, JSON.stringify(rows));
    }
});

test('multiple weekdays expand to independent backend rows and regroup when editing', () => {
    const values = [weekly({days_of_week: ['1', '3', '5']})];
    assert.deepEqual(validateAvailability(values), {});
    const payload = toAvailabilityInput(values);
    assert.deepEqual(payload.map((row) => row.day_of_week), [1, 3, 5]);
    assert.ok(payload.every((row) => row.days_of_week === undefined && row.start_time === '09:00:00'));
    assert.deepEqual(validateBackend(payload).errors, {});
    assert.deepEqual(availabilityToFormValues(payload), values);
    assert.deepEqual(toAvailabilityInput(availabilityToFormValues(payload)), payload);
    assert.equal(availabilityWindowCount(values), 3);
    for (const days_of_week of [[], null, 'Monday', ['1', '1'], ['7'], [[]], [true]]) {
        assert.ok(validateAvailability([weekly({days_of_week})])['availability.0.days_of_week']);
    }
});

test('edit grouping preserves separate times, blocked windows, date overrides and duplicate historical rows', () => {
    const rows = [
        ...toAvailabilityInput([weekly({days_of_week: ['1', '3']})]),
        ...toAvailabilityInput([weekly({days_of_week: ['5'], is_available: false})]),
        ...toAvailabilityInput([weekly({days_of_week: ['3'], start_time: '10:00'})]),
        ...toAvailabilityInput([weekly({schedule_type: 'date_override', availability_date: '2026-12-12'}), weekly({schedule_type: 'date_override', availability_date: '2026-12-13'})]),
    ];
    const before = JSON.stringify(rows);
    const form = availabilityToFormValues(rows);
    assert.equal(form.length, 5);
    assert.deepEqual(form[0].days_of_week, ['1', '3']);
    assert.equal(form[1].is_available, false);
    assert.equal(form[2].start_time, '10:00');
    assert.equal(form[3].availability_date, '2026-12-12');
    assert.equal(form[4].availability_date, '2026-12-13');
    assert.equal(JSON.stringify(rows), before);
    const duplicate = availabilityToFormValues([rows[0], rows[0]]);
    assert.equal(duplicate.length, 2);
    assert.ok(validateAvailability(duplicate)['availability.1.start_time']);
});

test('overlap checks include every selected weekday and permit disjoint days or blocked intersections', () => {
    const first = weekly({days_of_week: ['1', '3']});
    assert.ok(validateAvailability([first, weekly({days_of_week: ['3', '5'], start_time: '16:00', end_time: '18:00'})])['availability.1.start_time']);
    assert.deepEqual(validateAvailability([first, weekly({days_of_week: ['2', '4']})]), {});
    assert.deepEqual(validateAvailability([first, weekly({days_of_week: ['1'], is_available: false})]), {});
});

test('the window limit counts expanded weekdays rather than only displayed groups', () => {
    const groups = Array.from({length: 29}, (_, index) => weekly({days_of_week: ['0', '1', '2', '3', '4', '5', '6'],
        start_time: `00:${String(index).padStart(2, '0')}`, end_time: `00:${String(index + 1).padStart(2, '0')}`}));
    assert.equal(availabilityWindowCount(groups), 203);
    assert.ok(validateAvailability(groups).availability);
    assert.ok(validateBackend(toAvailabilityInput(groups)).errors.availability);
    assert.deepEqual(validateAvailability(groups.slice(0, 28)), {});
});

test('expanded backend field errors map to the correct grouped window', async () => {
    const rows = [weekly({days_of_week: ['1', '3', '5']}), weekly({schedule_type: 'date_override', availability_date: '2026-12-12'})];
    assert.equal(availabilityErrorField('availability.2.day_of_week', rows), 'availability.0.days_of_week');
    assert.equal(availabilityErrorField('availability.3.start_time', rows), 'availability.1.start_time');
    assert.equal(availabilityErrorField('availability.99.start_time', rows), 'availability');
    assert.equal(availabilityErrorField('name', rows), 'name');
    const values = listingToFormValues({name: 'Cabin', description: 'Quiet cabin', street_address: '1 Main St', city: 'San Jose', state: 'CA', zip_code: '95112',
        phone_number: '4085550123', cost_cents: '12500', max_guests: 4, check_in_time: '15:00:00', check_out_time: '11:00:00'});
    await assert.rejects(submitListing({...values, availability: rows}, async () => Response.json({success: false, errors: {'availability.3.start_time': 'Invalid date window'}}, {status: 400})),
        (error) => error.fieldErrors['availability.1.start_time'] === 'Invalid date window');
});

test('calendar prefill round-trips blocked/date rows and seconds, dropping persisted IDs from writes', () => {
    const rows = [{schedule_type: 'date_override', day_of_week: null, availability_date: '2026-12-12', start_time: '09:00:01', end_time: '17:00:00', is_available: false}];
    const values = availabilityToFormValues(rows);
    assert.equal(values[0].end_time, '17:00');
    assert.equal(values[0].start_time, '09:00:01');
    assert.deepEqual(toAvailabilityInput(values), rows);
    assert.equal(toAvailabilityInput([{...weekly(), listing_id: 999, availability_id: 3}])[0].listing_id, undefined);
});

test('edit refuses a response without a calendar rather than silently clearing it', async () => {
    await assert.rejects(loadListingForEdit('123', async () => Response.json({success: true, listing: {}, photos: []})), /availability schedule could not be loaded/);
});

test('create/edit/copy serialize schedules inside the listing JSON; invalid schedules never submit', async () => {
    const values = listingToFormValues({name: 'Cabin', description: 'Quiet cabin', street_address: '1 Main St', city: 'San Jose', state: 'CA', zip_code: '95112',
        phone_number: '4085550123', cost_cents: '12500', max_guests: 4, check_in_time: '15:00:00', check_out_time: '11:00:00'}, [], toAvailabilityInput([weekly()]));
    const methods = [];
    const request = async (path, options) => {
        methods.push(options.method);
        assert.deepEqual(JSON.parse(options.body.get('listing')).availability, toAvailabilityInput([weekly()]));
        return Response.json({success: true, listingId: '123'});
    };
    await submitListing(values, request);
    await submitListing(values, request, {listingId: '123'});
    assert.deepEqual(methods, ['POST', 'PUT']);
    await assert.rejects(submitListing({...values, availability: [weekly({end_time: '08:00'})]}, () => assert.fail('must not send')));
});
