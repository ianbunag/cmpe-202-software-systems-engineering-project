import assert from 'node:assert/strict';
import {test} from 'node:test';
import {dashboardPaths, fetchHostData, filterOwnedListings, formatMoney, listingStatusLabel} from '../src/pages/host/host-dashboard.js';

test('dashboard paths use supported periods/ZIPs and never include a client host id', () => {
    assert.deepEqual(dashboardPaths(), ['/host/analytics?days=30', '/host/bookings?days=30']);
    assert.deepEqual(dashboardPaths(90, '01234'), ['/host/analytics?days=90&zip_code=01234', '/host/bookings?days=90&zip_code=01234']);
    assert.equal(dashboardPaths(31), null);
    assert.equal(dashboardPaths(60, '9511'), null);
});

test('status labels distinguish pending approval, host/admin removal, and unknown historical actors', () => {
    assert.equal(listingStatusLabel('approved'), 'Approved');
    assert.equal(listingStatusLabel('pending'), 'Pending admin approval');
    assert.equal(listingStatusLabel('removed', 'host'), 'Removed by you');
    assert.equal(listingStatusLabel('removed', 'admin'), 'Removed by admin');
    assert.equal(listingStatusLabel('removed', null), 'Removed — source unknown');
});

test('directory filters compose status and address/name search without mutating listings', () => {
    const listings = Object.freeze([
        {name: 'Sunny Loft', street_address: '1 Main St', city: 'San Jose', state: 'CA', zip_code: '95112', status: 'pending'},
        {name: 'Cabin', city: 'Tahoe', zip_code: '96150', status: 'removed'},
    ]);
    assert.deepEqual(filterOwnedListings(listings, {query: ' SAN JOSE ', status: 'pending'}), [listings[0]]);
    assert.deepEqual(filterOwnedListings(listings, {query: '96150', status: 'removed'}), [listings[1]]);
    assert.deepEqual(filterOwnedListings(listings, {query: 'loft', status: 'removed'}), []);
    assert.equal(listings.length, 2);
});

test('price display preserves exact integer cents at the create-form boundary', () => {
    assert.equal(formatMoney('9007199254740991'), '$90,071,992,547,409.91');
    assert.equal(formatMoney('0'), '$0.00');
    assert.equal(formatMoney('101'), '$1.01');
});

test('host loading passes cancellation signal, uses both APIs, and handles stale-role access', async () => {
    const signal = new AbortController().signal;
    const paths = dashboardPaths();
    const calls = [];
    const request = async (path, options) => {
        calls.push([path, options.signal]);
        return {ok: true, status: 200, json: async () => ({success: true, value: path})};
    };
    assert.equal((await fetchHostData(paths, request, signal)).data.length, 2);
    assert.deepEqual(calls, paths.map((path) => [path, signal]));
    assert.deepEqual(await fetchHostData(paths, async () => ({status: 403}), signal), {forbidden: true});
    await assert.rejects(fetchHostData(paths, async () => ({ok: false, status: 500, json: async () => ({message: 'Try later'})}), signal), /Try later/);
    await assert.rejects(fetchHostData(paths, async () => {throw new TypeError('offline');}, signal), /offline/);
});
