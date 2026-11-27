import assert from 'node:assert/strict';
import {test} from 'node:test';
import {
    REMOVE_ERROR,
    countByStatus,
    filterListings,
    formatAddress,
    formatContact,
    formatGuests,
    formatHost,
    formatHours,
    formatNightlyCost,
    formatStayHours,
    formatTimestamp,
    interpretRemoveResponse,
    listingStatus,
    managementSummary,
    photoList,
    removeListingPath,
} from '../src/pages/management/management.js';

test('removeListingPath encodes the listing id', () => {
    assert.equal(removeListingPath('42'), '/admin/listings/42');
    assert.equal(removeListingPath('a/b'), '/admin/listings/a%2Fb');
});

test('photoList maps photo ids to admin photo URLs', () => {
    assert.deepEqual(photoList({listing_id: '12', photo_ids: ['3', '7']}), [
        {id: '3', url: '/admin/listings/12/photos/3'},
        {id: '7', url: '/admin/listings/12/photos/7'},
    ]);
    assert.deepEqual(photoList({listing_id: '12'}), []);
});

test('listingStatus derives removed, approved, and pending accurately', () => {
    assert.equal(listingStatus({status: 'removed'}), 'removed');
    assert.equal(listingStatus({deleted_on: '2026-11-26T00:00:00Z', approved_on: '2026-11-01T00:00:00Z'}), 'removed');
    assert.equal(listingStatus({approved_on: '2026-11-01T00:00:00Z', deleted_on: null}), 'approved');
    assert.equal(listingStatus({approved_on: null, deleted_on: null}), 'pending');
});

test('formatting helpers render listing fields cleanly', () => {
    assert.equal(
        formatAddress({street_address: '100 Main St', city: 'San Jose', state: 'CA', zip_code: '95112'}),
        '100 Main St, San Jose, CA 95112',
    );
    assert.equal(formatContact({phone_number: '555-0100', email: null}), '555-0100');
    assert.equal(formatContact({phone_number: '555-0100', email: 'a@b.com'}), '555-0100 · a@b.com');
    assert.equal(formatHost({name: 'Dana Lee', email: 'dana@example.com'}), 'Dana Lee (dana@example.com)');
    assert.equal(formatHost({name: 'Dana Lee', email: null}), 'Dana Lee');
    assert.equal(formatHost({name: null, email: 'dana@example.com'}), 'dana@example.com');
    assert.equal(formatHost(null), 'Unknown host');
    assert.equal(formatNightlyCost(15000), '$150 / night');
    assert.equal(formatGuests(1), '1 guest');
    assert.equal(formatGuests(4), '4 guests');
    assert.equal(formatStayHours({check_in_time: '15:00:00', check_out_time: '11:00:00'}), 'In 3:00 PM · Out 11:00 AM');
    assert.equal(
        formatHours({check_in_time: '15:00:00', check_out_time: '11:00:00', operating_hours_start: null, operating_hours_end: null}),
        'Check-in 3:00 PM · Check-out 11:00 AM',
    );
    assert.equal(formatTimestamp(null), '—');
    assert.equal(formatTimestamp('2026-11-01T12:00:00Z', 'UTC'), 'Nov 1, 2026');
});

test('countByStatus and filterListings summarize and filter by status and search query', () => {
    const listings = [
        {listing_id: '1', name: 'Sunny Loft', city: 'San Jose', state: 'CA', zip_code: '95112', status: 'approved', host: {name: 'Dana Lee', email: 'dana@example.com'}},
        {listing_id: '2', name: 'Mountain Cabin', city: 'Tahoe', state: 'CA', zip_code: '96150', status: 'pending', host: {name: 'Alex Kim', email: 'alex@example.com'}},
        {listing_id: '3', name: 'Bay Studio', city: 'Oakland', state: 'CA', zip_code: '94607', status: 'removed', host: {name: 'Sam Patel', email: 'sam@example.com'}},
        {listing_id: '4', name: 'Garden Suite', city: 'San Jose', state: 'CA', zip_code: '95113', status: 'approved', host: {name: 'Dana Lee', email: 'dana@example.com'}},
    ];

    assert.deepEqual(countByStatus(listings), {all: 4, approved: 2, pending: 1, removed: 1});
    assert.equal(filterListings(listings).length, 4);
    assert.deepEqual(filterListings(listings, {status: 'pending'}).map((l) => l.listing_id), ['2']);
    assert.deepEqual(filterListings(listings, {query: 'san jose'}).map((l) => l.listing_id), ['1', '4']);
    assert.deepEqual(filterListings(listings, {status: 'approved', query: 'suite'}).map((l) => l.listing_id), ['4']);
    assert.deepEqual(filterListings(listings, {query: 'sam@example.com'}).map((l) => l.listing_id), ['3']);
});

test('managementSummary counts total and per-status listings', () => {
    assert.equal(managementSummary([]), 'No listings found on the platform.');
    assert.equal(
        managementSummary([
            {status: 'approved'},
            {status: 'pending'},
            {status: 'removed'},
            {status: 'approved'},
        ]),
        '4 listings total · 2 approved · 1 pending · 1 removed',
    );
});

test('interpretRemoveResponse handles success, 409, 404, and server errors with user-facing copy', () => {
    const ok = interpretRemoveResponse({ok: true, status: 200}, {success: true}, 'Cabin');
    assert.equal(ok.action, 'mark-removed');
    assert.equal(ok.severity, 'success');
    assert.equal(ok.message, '“Cabin” has been removed and is no longer visible to customers.');

    const conflict = interpretRemoveResponse({ok: false, status: 409}, {success: false}, 'Cabin');
    assert.equal(conflict.action, 'mark-removed');
    assert.equal(conflict.severity, 'info');

    const missing = interpretRemoveResponse({ok: false, status: 404}, {success: false}, 'Cabin');
    assert.equal(missing.action, 'drop');
    assert.equal(missing.severity, 'info');

    const failed = interpretRemoveResponse({ok: false, status: 500}, {message: 'Server busy'}, 'Cabin');
    assert.equal(failed.action, 'none');
    assert.equal(failed.severity, 'error');
    assert.equal(failed.message, 'Server busy');

    const fallback = interpretRemoveResponse({ok: false, status: 500}, null, 'Cabin');
    assert.equal(fallback.message, REMOVE_ERROR);
});
