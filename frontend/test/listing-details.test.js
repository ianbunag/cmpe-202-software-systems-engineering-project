import assert from 'node:assert/strict';
import {test} from 'node:test';
import {fetchListingDetails, formatScheduleRow, listingDetailsPath, loginAsGuest} from '../src/pages/listings/listing-details.js';

test('listing read paths accept unsigned bigint IDs without allowing path injection', () => {
    for (const id of ['1', '123', '18446744073709551615']) assert.equal(listingDetailsPath(id), `/host/listings/${id}`);
    for (const id of [undefined, '', '0', '-1', '../login', '1?owner=true', '18446744073709551616']) assert.equal(listingDetailsPath(id), null);
});

test('listing fetch uses the host endpoint and preserves server-provided ownership', async () => {
    for (const isOwner of [true, false]) {
        const listing = {id: '123', isOwner};
        const result = await fetchListingDetails('123', async (path) => {
            assert.equal(path, '/host/listings/123');
            return Response.json({success: true, listing});
        });
        assert.deepEqual(result, {listing});
    }
});

test('invalid and missing listings produce not-found states', async () => {
    assert.deepEqual(await fetchListingDetails('../123', () => assert.fail('must not request')), {notFound: true});
    assert.deepEqual(await fetchListingDetails('123', async () => new Response('', {status: 404})), {notFound: true});
});

test('server and network errors produce readable errors instead of listing content', async () => {
    const denied = await fetchListingDetails('123', async () => Response.json({message: 'Forbidden'}, {status: 403}));
    assert.equal(denied.error, 'Forbidden');
    for (const request of [
        async () => new Response('bad gateway', {status: 502}),
        async () => Response.json({success: true}),
        async () => {throw new Error('offline');},
    ]) assert.equal(typeof (await fetchListingDetails('123', request)).error, 'string');
});

test('guest login waits for logout and replaces the route with exactly /login', async () => {
    const calls = [];
    let finish;
    const pending = loginAsGuest(() => new Promise((resolve) => {finish = resolve; calls.push('logout');}), (...args) => calls.push(args));
    assert.deepEqual(calls, ['logout']);
    finish();
    await pending;
    assert.deepEqual(calls, ['logout', ['/login', {replace: true}]]);
});

test('failed logout does not navigate', async () => {
    await assert.rejects(loginAsGuest(async () => {throw new Error('failed');}, () => assert.fail('must not navigate')), /failed/);
});

test('schedule labels distinguish weekly, exact-date, and blocked windows', () => {
    const row = {schedule_type: 'weekly', day_of_week: 1, start_time: '09:00:00', end_time: '17:00:00', is_available: true};
    assert.equal(formatScheduleRow(row), 'Monday: 9:00 AM – 5:00 PM');
    assert.equal(formatScheduleRow({...row, is_available: false}), 'Monday: 9:00 AM – 5:00 PM (blocked)');
    assert.match(formatScheduleRow({...row, schedule_type: 'date_override', availability_date: '2026-11-26'}), /Nov 26, 2026/);
});
