import assert from 'node:assert/strict';
import {test} from 'node:test';
import {validateAvailability} from '../utils/listing-availability.js';
import {resolveRentalStay} from '../services/rentals.js';
import {createListing} from '../services/listings.js';
import {validateListingInput} from '../utils/listing-input.js';

const weekly = (overrides = {}) => ({schedule_type: 'weekly', day_of_week: 1, availability_date: null,
    start_time: '09:00', end_time: '17:00', is_available: true, ...overrides});
const dated = (date, overrides = {}) => weekly({schedule_type: 'date_override', day_of_week: null, availability_date: date, ...overrides});

test('validates and normalizes weekly, date override, block, and second-precision windows', () => {
    const result = validateAvailability([weekly(), dated('2028-02-29'), weekly({is_available: false, start_time: '12:00:01', end_time: '13:00:02'})]);
    assert.deepEqual(result.errors, {});
    assert.equal(result.availability[0].start_time, '09:00:00');
    assert.equal(result.availability[2].start_time, '12:00:01');
    assert.deepEqual(validateAvailability([]).availability, []);
    assert.equal(validateAvailability(undefined).availability, undefined);
});

test('rejects malformed arrays, IDs/extra fields, invalid targets, dates, booleans and time ranges', () => {
    for (const value of [null, {}, 'weekly', Array(201).fill(weekly())]) assert.ok(validateAvailability(value).errors.availability);
    for (const value of [null, [], weekly({listing_id: 999}), weekly({availability_id: 123}), weekly({day_of_week: '1'}), weekly({day_of_week: 7}),
        weekly({availability_date: '2026-12-12'}), dated('2026-02-29'), dated('0999-12-31'), dated('2026-12-12', {day_of_week: 1}),
        weekly({schedule_type: 'other'}), weekly({is_available: 'false'}), weekly({start_time: '24:00'}), weekly({start_time: '17:00'}), weekly({start_time: '22:00', end_time: '02:00'})]) {
        assert.ok(Object.keys(validateAvailability([value]).errors).length, JSON.stringify(value));
    }
});

test('rejects overlaps within one target/type, permits adjacent windows, independent days, and open/block intersections', () => {
    assert.ok(validateAvailability([weekly(), weekly({start_time: '16:00', end_time: '18:00'})]).errors['availability.1.start_time']);
    assert.ok(validateAvailability([dated('2026-12-12'), dated('2026-12-12')]).errors['availability.1.start_time']);
    assert.deepEqual(validateAvailability([weekly(), weekly({start_time: '17:00', end_time: '18:00'}), weekly({day_of_week: 2}), weekly({is_available: false}), dated('2026-12-12')]).errors, {});
});

test('saved schedule semantics support bookable stays, blocks, date overrides and operating-hour checks', () => {
    const listing = {max_guests: 4, operating_hours_start: '08:00:00', operating_hours_end: '18:00:00'};
    const stay = {checkInDate: '2026-12-07', nights: 2, guests: 2, checkInTime: '10:00:00'};
    const schedule = validateAvailability([weekly(), weekly({day_of_week: 2})]).availability;
    assert.equal(resolveRentalStay(listing, schedule, stay, false).scheduleOpen, true);
    assert.equal(resolveRentalStay(listing, schedule, stay, true).hasBookingConflict, true);
    assert.equal(resolveRentalStay(listing, [], stay, false).scheduleOpen, false);
    const block = validateAvailability([weekly({is_available: false, start_time: '09:00', end_time: '11:00'})]).availability;
    assert.equal(resolveRentalStay(listing, [...schedule, ...block], stay, false).scheduleOpen, false);
    const closedDate = validateAvailability([dated('2026-12-08', {is_available: false})]).availability;
    assert.equal(resolveRentalStay(listing, [...schedule, ...closedDate], stay, false).scheduleOpen, false);
    const replacement = validateAvailability([dated('2026-12-07', {start_time: '12:00', end_time: '14:00'})]).availability;
    assert.equal(resolveRentalStay(listing, [...schedule, ...replacement], stay, false).scheduleOpen, false);
    assert.equal(resolveRentalStay(listing, schedule, {...stay, checkInTime: '07:00:00'}, false).scheduleOpen, false);
});

test('listing input extracts and validates availability separately from whitelisted listing columns', () => {
    const parsed = validateListingInput(JSON.stringify({availability: [weekly()]}));
    assert.equal(parsed.listing.availability, undefined);
    assert.equal(parsed.availability[0].day_of_week, 1);
    assert.ok(!Object.keys(parsed.errors).some((key) => key.startsWith('availability')));
    assert.ok(validateListingInput(JSON.stringify({availability: [weekly({host_id: 123})]})).errors['availability.0']);
});

test('creation inserts calendar rows with the new listing, and calendar failures roll back photos/listing', async () => {
    const committed = [];
    let fail = false;
    const database = {transaction: async (callback) => {
        const pending = [];
        const result = await callback((table) => ({insert: async (values) => {
            if (table === 'listing_availability' && fail) throw new Error('calendar failure');
            pending.push({table, values}); return [123];
        }}));
        committed.push(...pending); return result;
    }};
    const availability = validateAvailability([weekly()]).availability;
    const input = {listing: {name: 'Scheduled cabin'}, photos: [{photo_data: Buffer.from('photo')}], availability};
    await createListing(database, 42, input);
    assert.deepEqual(committed.map((row) => row.table), ['listing', 'listing_photo', 'listing_availability']);
    assert.equal(committed[0].values.approved_on, null);
    assert.equal(committed[2].values[0].listing_id, 123);
    fail = true;
    await assert.rejects(createListing(database, 42, input), /calendar failure/);
    assert.equal(committed.length, 3);
});
