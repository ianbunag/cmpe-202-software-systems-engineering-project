import assert from 'node:assert/strict';
import {test} from 'node:test';
import {
    DEFAULT_SORT, buildAnalyticsPath, describeScope, formatCancellations, formatDateRange,
    formatLastActivity, isZipFilterValue, sortListings, zipFilterError,
} from '../src/pages/admin/analytics.js';

function listing(overrides = {}) {
    return {
        listing_id: 1, name: 'Cabin', host_name: 'Dana Lee', zip_code: '95112', status: 'approved',
        occupied_nights: 0, reserved_nights: 0, stays: 0, stay_cancellations: 0, cancellation_rate: null,
        ...overrides,
    };
}

test('ZIP filter accepts blank or exactly five digits', () => {
    for (const value of ['', '95112']) {
        assert.equal(isZipFilterValue(value), true);
        assert.equal(zipFilterError(value), '');
    }
    for (const value of ['9', '9511', '951123', '95112-1234', 'abcde']) {
        assert.equal(isZipFilterValue(value), false);
        assert.equal(zipFilterError(value), 'Enter a 5-digit ZIP code.');
    }
});

test('builds the analytics path and omits empty filters', () => {
    assert.equal(buildAnalyticsPath(), '/admin/analytics?days=30');
    assert.equal(buildAnalyticsPath({days: 60, zipCode: '', hostId: ''}), '/admin/analytics?days=60');
    assert.equal(
        buildAnalyticsPath({days: 90, zipCode: '95112', hostId: '17'}),
        '/admin/analytics?days=90&zip_code=95112&host_id=17',
    );
});

test('sorts text columns and numeric columns in both directions without mutating the input', () => {
    const input = [
        listing({listing_id: 1, name: 'Bungalow', occupied_nights: 5}),
        listing({listing_id: 2, name: 'Alum Rock cottage', occupied_nights: 20}),
        listing({listing_id: 3, name: 'Cabin', occupied_nights: 12}),
    ];
    assert.deepEqual(sortListings(input, 'name').map((row) => row.listing_id), [2, 1, 3]);
    assert.deepEqual(sortListings(input, 'occupied_nights', 'desc').map((row) => row.listing_id), [2, 3, 1]);
    assert.deepEqual(input.map((row) => row.listing_id), [1, 2, 3]);
});

test('cancellation sort ranks by count, then rate, then listings with no stays last', () => {
    const rows = [
        listing({listing_id: 1, name: 'A none', stays: 0}),
        listing({listing_id: 2, name: 'B low', stays: 10, stay_cancellations: 3, cancellation_rate: 0.3}),
        listing({listing_id: 3, name: 'C high', stays: 6, stay_cancellations: 3, cancellation_rate: 0.5}),
        listing({listing_id: 4, name: 'D most', stays: 8, stay_cancellations: 4, cancellation_rate: 0.5}),
        listing({listing_id: 5, name: 'E zero', stays: 4, stay_cancellations: 0, cancellation_rate: 0}),
    ];
    assert.deepEqual(sortListings(rows, 'cancellations', 'desc').map((row) => row.listing_id), [4, 3, 2, 5, 1]);
    assert.deepEqual(sortListings(rows, 'cancellations', 'asc').map((row) => row.listing_id), [1, 5, 2, 3, 4]);
});

test('last activity sorts newest first by default and ties fall back to name', () => {
    const rows = [
        listing({listing_id: 1, name: 'Old', last_activity: '2026-11-18T16:54:53.000Z'}),
        listing({listing_id: 2, name: 'Newest', last_activity: '2026-11-24T19:57:37.000Z'}),
        listing({listing_id: 3, name: 'Middle', last_activity: '2026-11-24T19:54:25.000Z'}),
        listing({listing_id: 4, name: 'Also old', last_activity: '2026-11-18T16:54:53.000Z'}),
    ];
    assert.deepEqual(DEFAULT_SORT, {key: 'last_activity', direction: 'desc'});
    assert.deepEqual(sortListings(rows, DEFAULT_SORT.key, DEFAULT_SORT.direction).map((row) => row.listing_id), [2, 3, 4, 1]);
    assert.deepEqual(sortListings(rows, 'last_activity', 'asc').map((row) => row.listing_id), [4, 1, 3, 2]);
});

test('formats last activity in the given time zone', () => {
    assert.equal(formatLastActivity('2026-11-24T19:57:37.000Z', 'America/Los_Angeles'), 'Nov 24, 2026, 11:57 AM');
    assert.equal(formatLastActivity('2026-11-24T19:57:37.000Z', 'UTC'), 'Nov 24, 2026, 7:57 PM');
});

test('ties fall back to name then listing id', () => {
    const rows = [
        listing({listing_id: 9, name: 'Same'}),
        listing({listing_id: 2, name: 'Same'}),
        listing({listing_id: 5, name: 'Another'}),
    ];
    assert.deepEqual(sortListings(rows, 'occupied_nights', 'desc').map((row) => row.listing_id), [5, 2, 9]);
});

test('formats the cancellation cell for each case', () => {
    assert.deepEqual(formatCancellations(listing()), {count: null, detail: 'No stays', muted: true});
    assert.deepEqual(
        formatCancellations(listing({stays: 8, stay_cancellations: 0, cancellation_rate: 0})),
        {count: null, detail: '0 of 8 stays', muted: true},
    );
    assert.deepEqual(
        formatCancellations(listing({stays: 8, stay_cancellations: 3, cancellation_rate: 0.375})),
        {count: 3, detail: 'of 8 stays · 38%', muted: false},
    );
    assert.deepEqual(
        formatCancellations(listing({stays: 2, stay_cancellations: 1, cancellation_rate: 0.5})),
        {count: 1, detail: 'of 2 stays (few stays)', muted: false},
    );
});

test('formats date ranges without time-zone shifts', () => {
    assert.equal(formatDateRange({start: '2026-09-30', end: '2026-10-29'}), 'Sep 30 – Oct 29, 2026');
    assert.equal(formatDateRange({start: '2026-12-15', end: '2027-01-13'}), 'Dec 15, 2026 – Jan 13, 2027');
    assert.equal(formatDateRange({start: '2026-10-01', end: '2026-10-01'}), 'Oct 1 – Oct 1, 2026');
});

test('describes the active filters', () => {
    const hosts = [{host_id: 7, name: 'Dana Lee', email: 'dana@example.com'}];
    assert.equal(describeScope({zip_code: null, host_id: null, hosts}), 'Showing all listings');
    assert.equal(describeScope({zip_code: '95112', host_id: null, hosts}), 'Showing listings in 95112');
    assert.equal(describeScope({zip_code: null, host_id: 7, hosts}), 'Showing listings for Dana Lee');
    assert.equal(describeScope({zip_code: '95112', host_id: 7, hosts}), 'Showing listings in 95112 for Dana Lee');
    assert.equal(describeScope({zip_code: null, host_id: 99, hosts}), 'Showing listings for host 99');
});
