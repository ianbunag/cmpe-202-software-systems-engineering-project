import assert from 'node:assert/strict';
import {test} from 'node:test';
import {
    buildAnalytics, dayNumber, formatDay, getDateRange, getWindows,
    listingStatus, measureBooking, parseAnalyticsQuery,
} from '../utils/admin-analytics.js';

const TODAY = '2026-10-30';

function measure(checkIn, checkOut, canceledOn = null, options = {}) {
    return measureBooking(
        {check_in_date: checkIn, check_out_date: checkOut, canceled_on: canceledOn},
        {today: TODAY, days: 30, ...options},
    );
}

function nights(result) {
    return [result.occupiedNights, result.reservedNights];
}

test('query defaults to 30 days with no filters', () => {
    assert.deepEqual(parseAnalyticsQuery({}), {value: {days: 30, zipCode: null, hostId: null}});
    assert.deepEqual(parseAnalyticsQuery({zip_code: '', host_id: ''}).value, {days: 30, zipCode: null, hostId: null});
});

test('query accepts valid periods and filters', () => {
    assert.deepEqual(
        parseAnalyticsQuery({days: '90', zip_code: '95112', host_id: '17'}).value,
        {days: 90, zipCode: '95112', hostId: 17},
    );
});

test('query rejects invalid values with the documented messages', () => {
    assert.equal(parseAnalyticsQuery({days: '45'}).error, 'days must be 30, 60, or 90.');
    assert.equal(parseAnalyticsQuery({days: ['30', '60']}).error, 'days must be 30, 60, or 90.');
    for (const zip of ['9511', '951123', '95112-1234', 'abcde']) {
        assert.equal(parseAnalyticsQuery({zip_code: zip}).error, 'zip_code must be a 5-digit ZIP code.');
    }
    for (const host of ['0', '-1', '1.5', 'abc', '99999999999999999999']) {
        assert.equal(parseAnalyticsQuery({host_id: host}).error, 'host_id must be a positive whole number.');
    }
});

test('day numbers round-trip and reject impossible dates', () => {
    assert.equal(formatDay(dayNumber('2026-10-30') + 1), '2026-10-31');
    assert.equal(dayNumber('2026-03-01') - dayNumber('2026-02-28'), 1);
    assert.throws(() => dayNumber('2026-02-30'), RangeError);
    assert.throws(() => dayNumber('10/30/2026'), RangeError);
});

test('windows are N nights each and do not overlap', () => {
    const windows = getWindows(TODAY, 30);
    assert.equal(formatDay(windows.occupied.start), '2026-09-30');
    assert.equal(formatDay(windows.occupied.end), '2026-10-29');
    assert.equal(formatDay(windows.reserved.start), '2026-10-30');
    assert.equal(formatDay(windows.reserved.end), '2026-11-28');
    assert.deepEqual(getDateRange(TODAY, 30), {from: '2026-09-30', to: '2026-11-28'});
});

test('ongoing booking splits at today: tonight is still reserved', () => {
    assert.deepEqual(nights(measure('2026-10-28', '2026-11-01')), [2, 2]);
});

test('check-in day\'s night becomes occupied the day after check-in', () => {
    assert.deepEqual(nights(measure('2026-10-30', '2026-11-02')), [0, 3]);
    assert.deepEqual(nights(measure('2026-10-29', '2026-11-02')), [1, 3]);
});

test('the last night of a stay turns occupied once check-out day arrives', () => {
    assert.deepEqual(nights(measure('2026-10-29', '2026-10-31')), [1, 1]);
    assert.deepEqual(measureBooking(
        {check_in_date: '2026-10-29', check_out_date: '2026-10-31', canceled_on: null},
        {today: '2026-10-31', days: 30},
    ).reservedNights, 0);
});

test('a booking that checks out today adds no extra night', () => {
    assert.deepEqual(nights(measure('2026-10-27', '2026-10-30')), [3, 0]);
});

test('future bookings are reserved only', () => {
    assert.deepEqual(nights(measure('2026-11-05', '2026-11-08')), [0, 3]);
});

test('nights are clipped to each window', () => {
    assert.deepEqual(nights(measure('2026-09-20', '2026-10-05')), [5, 0]);
    assert.deepEqual(nights(measure('2026-11-25', '2026-12-05')), [0, 4]);
    assert.deepEqual(nights(measure('2026-09-20', '2026-10-05', null, {days: 60})), [15, 0]);
});

test('cancelled mid-stay keeps the nights that happened', () => {
    const result = measure('2026-10-25', '2026-10-30', '2026-10-27');
    assert.deepEqual(nights(result), [2, 0]);
    assert.equal(result.isStay, true);
    assert.equal(result.isStayCancellation, true);
});

test('cancelled on arrival day counts as a stay cancellation with no nights', () => {
    const result = measure('2026-10-29', '2026-11-02', '2026-10-29');
    assert.deepEqual(nights(result), [0, 0]);
    assert.equal(result.isStay, true);
    assert.equal(result.isStayCancellation, true);
});

test('cancelled before arrival is neither a stay nor a stay cancellation', () => {
    for (const result of [
        measure('2026-11-05', '2026-11-08', '2026-10-20'),
        measure('2026-10-15', '2026-10-18', '2026-10-10'),
    ]) {
        assert.deepEqual(nights(result), [0, 0]);
        assert.equal(result.isStay, false);
        assert.equal(result.isStayCancellation, false);
    }
});

test('a cancellation dated after the stay ended is a completed stay', () => {
    const result = measure('2026-10-20', '2026-10-25', '2026-10-28');
    assert.deepEqual(nights(result), [5, 0]);
    assert.equal(result.isStay, true);
    assert.equal(result.isStayCancellation, false);
});

test('stays only include bookings that checked in inside the window', () => {
    assert.equal(measure('2026-09-20', '2026-10-05').isStay, false);
    assert.equal(measure('2026-11-05', '2026-11-08').isStay, false);
    assert.equal(measure('2026-09-30', '2026-10-03').isStay, false);
    assert.equal(measure('2026-10-01', '2026-10-03').isStay, true);
    assert.equal(measure('2026-10-30', '2026-11-02').isStay, true);
});

test('removed listings keep occupied history but lose reserved nights', () => {
    assert.deepEqual(nights(measure('2026-10-28', '2026-11-01', null, {listingRemoved: true})), [2, 0]);
});

test('cancelling today never reduces occupied nights, only reserved ones', () => {
    assert.deepEqual(nights(measure('2026-10-28', '2026-11-01')), [2, 2]);
    assert.deepEqual(nights(measure('2026-10-28', '2026-11-01', TODAY)), [2, 0]);
});

test('listing status prefers removed, then pending, then approved', () => {
    const date = new Date('2026-10-01T00:00:00Z');
    assert.equal(listingStatus({approved_on: null, deleted_on: null}), 'pending');
    assert.equal(listingStatus({approved_on: date, deleted_on: null}), 'approved');
    assert.equal(listingStatus({approved_on: date, deleted_on: date}), 'removed');
    assert.equal(listingStatus({approved_on: null, deleted_on: date}), 'removed');
});

function sampleListings() {
    const approved = new Date('2026-09-01T00:00:00Z');
    const removed = new Date('2026-10-20T00:00:00Z');
    return [
        {listing_id: 1, name: 'Mountain cabin', host_id: 7, host_name: 'Dana Lee', zip_code: '95112', approved_on: approved, deleted_on: null, updated_at: approved},
        {listing_id: 2, name: 'Garden studio', host_id: 7, host_name: 'Dana Lee', zip_code: '95112', approved_on: null, deleted_on: null, updated_at: new Date('2026-08-15T00:00:00Z')},
        {listing_id: 3, name: 'Lakeside condo', host_id: 8, host_name: 'Sam Ortiz', zip_code: '95125', approved_on: approved, deleted_on: removed, updated_at: removed},
    ];
}

function dayOffset(offset) {
    return formatDay(dayNumber(TODAY) + offset);
}

test('builds listing rows, counts, totals, and echoes the filters', () => {
    const bookings = [];
    for (let index = 0; index < 8; index += 1) {
        const checkIn = dayOffset(-20 + index);
        const checkOut = dayOffset(-20 + index + 2);
        bookings.push({
            listing_id: 1,
            check_in_date: checkIn,
            check_out_date: checkOut,
            canceled_on: index < 3 ? dayOffset(-20 + index + 1) : null,
        });
    }
    bookings.push({listing_id: 1, check_in_date: dayOffset(5), check_out_date: dayOffset(8), canceled_on: null});
    bookings.push({listing_id: 3, check_in_date: dayOffset(-10), check_out_date: dayOffset(-7), canceled_on: null});
    bookings.push({listing_id: 3, check_in_date: dayOffset(3), check_out_date: dayOffset(5), canceled_on: null});
    bookings.push({listing_id: 99, check_in_date: dayOffset(-1), check_out_date: dayOffset(1), canceled_on: null});

    const hosts = [{host_id: 7, name: 'Dana Lee', email: 'dana@example.com'}];
    const result = buildAnalytics({today: TODAY, days: 30, zipCode: '95112', hostId: 7, listings: sampleListings(), bookings, hosts});

    assert.equal(result.as_of, TODAY);
    assert.equal(result.period_days, 30);
    assert.equal(result.zip_code, '95112');
    assert.equal(result.host_id, 7);
    assert.deepEqual(result.hosts, hosts);
    assert.deepEqual(result.listing_counts, {total: 3, pending: 1, approved: 1, removed: 1});

    const [cabin, studio, condo] = result.listings;
    assert.equal(cabin.status, 'approved');
    assert.equal(cabin.stays, 8);
    assert.equal(cabin.stay_cancellations, 3);
    assert.equal(cabin.cancellation_rate, 0.375);
    assert.equal(cabin.reserved_nights, 3);
    assert.equal(cabin.occupied_nights, 3 * 1 + 5 * 2);

    assert.equal(studio.status, 'pending');
    assert.deepEqual([studio.occupied_nights, studio.reserved_nights, studio.stays], [0, 0, 0]);
    assert.equal(studio.cancellation_rate, null);

    assert.equal(condo.status, 'removed');
    assert.deepEqual([condo.occupied_nights, condo.reserved_nights], [3, 0]);

    assert.deepEqual(
        result.listings.map((row) => row.last_activity),
        sampleListings().map((listing) => listing.updated_at),
    );

    assert.equal(result.nights.occupied, cabin.occupied_nights + 3);
    assert.equal(result.nights.reserved, 3);
});

test('empty data is valid', () => {
    const result = buildAnalytics({today: TODAY, days: 60, listings: [], bookings: [], hosts: []});
    assert.equal(result.zip_code, null);
    assert.equal(result.host_id, null);
    assert.deepEqual(result.listing_counts, {total: 0, pending: 0, approved: 0, removed: 0});
    assert.deepEqual(result.nights, {occupied: 0, reserved: 0});
    assert.deepEqual(result.listings, []);
    assert.deepEqual(result.hosts, []);
});
