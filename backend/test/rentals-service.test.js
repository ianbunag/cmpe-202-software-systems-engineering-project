import assert from 'node:assert/strict';
import {test} from 'node:test';
import {
    costRating, datesOfStay, resolveDayWindows, resolveRentalStay, resolveStayAvailability, subtractWindows, toPublicReview,
    toRatingSummary,
} from '../services/rentals.js';

const LISTING = {operating_hours_start: null, operating_hours_end: null};

function weekly(day, start, end, available = 1) {
    return {schedule_type: 'weekly', day_of_week: day, availability_date: null, start_time: start, end_time: end, is_available: available};
}

function override(date, start, end, available = 1) {
    return {schedule_type: 'date_override', day_of_week: null, availability_date: date, start_time: start, end_time: end, is_available: available};
}

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6].map((day) => weekly(day, '00:00:00', '23:59:59'));

test('lists each night of a stay, crossing month boundaries', () => {
    assert.deepEqual(datesOfStay('2026-11-29', 3), ['2026-11-29', '2026-11-30', '2026-12-01']);
});

test('rates cost in four bands', () => {
    assert.deepEqual([0, 9999, 10000, 19999, 20000, 34999, 35000, 100000].map(costRating), [1, 1, 2, 2, 3, 3, 4, 4]);
});

test('merges open windows and removes blocked intervals', () => {
    const open = [{start: '13:00:00', end: '18:00:00'}, {start: '09:00:00', end: '14:00:00'}];
    assert.deepEqual(subtractWindows(open, [{start: '12:00:00', end: '15:00:00'}]), [
        {start: '09:00:00', end: '12:00:00'},
        {start: '15:00:00', end: '18:00:00'},
    ]);
    assert.deepEqual(subtractWindows(open, [{start: '08:00:00', end: '19:00:00'}]), []);
});

test('uses the weekly schedule for the matching weekday', () => {
    // 2026-11-02 is a Monday.
    const schedule = [weekly(1, '09:00:00', '17:00:00'), weekly(2, '10:00:00', '12:00:00')];
    assert.deepEqual(resolveDayWindows(schedule, '2026-11-02'), [{start: '09:00:00', end: '17:00:00'}]);
    assert.deepEqual(resolveDayWindows(schedule, '2026-11-01'), []);
});

test('date overrides replace the weekly schedule', () => {
    const schedule = [...EVERY_DAY, override('2026-11-26', '00:00:00', '23:59:59', 0)];
    assert.deepEqual(resolveDayWindows(schedule, '2026-11-26'), []);
    assert.deepEqual(resolveDayWindows([...EVERY_DAY, override('2026-11-26', '10:00:00', '12:00:00')], '2026-11-26'), [
        {start: '10:00:00', end: '12:00:00'},
    ]);
});

test('a stay is open only when every night has a window', () => {
    const blocked = [...EVERY_DAY, override('2026-11-12', '00:00:00', '23:59:59', 0)];
    const dates = datesOfStay('2026-11-10', 3);
    assert.equal(resolveStayAvailability(LISTING, EVERY_DAY, dates).scheduleOpen, true);
    assert.equal(resolveStayAvailability(LISTING, blocked, dates).scheduleOpen, false);
    assert.equal(resolveStayAvailability(LISTING, [], dates).scheduleOpen, false);
});

test('a directly opened listing checks guest capacity and booking conflicts', () => {
    const listing = {...LISTING, max_guests: 2};
    const stay = {checkInDate: '2026-11-10', nights: 2, checkInTime: null, guests: 2};
    const open = resolveRentalStay(listing, EVERY_DAY, stay, false);
    assert.equal(open.scheduleOpen, true);
    assert.deepEqual(open.availableTimes, [{start: '00:00:00', end: '23:59:59'}]);

    assert.equal(resolveRentalStay(listing, EVERY_DAY, {...stay, guests: 3}, false).scheduleOpen, false);

    const booked = resolveRentalStay(listing, EVERY_DAY, stay, true);
    assert.equal(booked.hasBookingConflict, true);
    assert.deepEqual(booked.availableTimes, []);
});

test('a listing opened without a stay has no availability', () => {
    assert.deepEqual(resolveRentalStay({...LISTING, max_guests: 2}, [], null, false), {
        availableTimes: [], scheduleOpen: false, hasBookingConflict: false,
    });
});

test('check-in time must fall in an open window and operating hours', () => {
    const schedule = [0, 1, 2, 3, 4, 5, 6].map((day) => weekly(day, '09:00:00', '21:00:00'));
    const dates = datesOfStay('2026-11-10', 1);
    const staffed = {operating_hours_start: '10:00:00', operating_hours_end: '18:00:00'};
    assert.equal(resolveStayAvailability(LISTING, schedule, dates, '15:00:00').scheduleOpen, true);
    assert.equal(resolveStayAvailability(LISTING, schedule, dates, '22:00:00').scheduleOpen, false);
    assert.equal(resolveStayAvailability(staffed, schedule, dates, '09:30:00').scheduleOpen, false);
    assert.deepEqual(resolveStayAvailability(LISTING, schedule, dates).availableTimes, [{start: '09:00:00', end: '21:00:00'}]);
});

test('summarizes ratings to one decimal place', () => {
    assert.deepEqual(toRatingSummary({rating: '4.3333', review_count: 3}), {rating: 4.3, reviewCount: 3});
    assert.deepEqual(toRatingSummary({rating: 5, review_count: '1'}), {rating: 5, reviewCount: 1});
});

test('shows only the reviewer\'s first name in public reviews', () => {
    const row = {review_id: 8, rating: 4, comment: 'Cozy', created_at: new Date('2026-11-23T08:00:00Z'), reviewer_name: '  Ada  M. Lovelace'};
    assert.deepEqual(toPublicReview(row), {id: '8', rating: 4, comment: 'Cozy', reviewerName: 'Ada', createdAt: '2026-11-23T08:00:00.000Z'});
    assert.equal(toPublicReview({...row, reviewer_name: ' '}).reviewerName, 'Guest');
});
