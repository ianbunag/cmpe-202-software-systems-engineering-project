import assert from 'node:assert/strict';
import {test} from 'node:test';
import {deleteListing, fetchListingDetails, formatScheduleRow, listingDetailsPath, loginAsGuest} from '../src/pages/listings/listing-details.js';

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
    assert.equal(denied.forbidden, true);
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

test('confirmed deletion sends DELETE and accepts only an empty 204 before redirecting', async () => {
    const calls = [];
    const deleted = await deleteListing('123', async (path, options) => {
        calls.push([path, options]);
        return {status: 204, json: () => assert.fail('204 must not be parsed as JSON')};
    }, (...args) => calls.push(args));
    assert.equal(deleted, true);
    assert.deepEqual(calls, [['/host/listings/123', {method: 'DELETE'}], ['/listings', {replace: true}]]);
});

test('failed deletion, unexpected success codes, and network errors redirect to the forbidden page', async () => {
    for (const request of [
        async () => new Response('', {status: 403}),
        async () => new Response('', {status: 500}),
        async () => new Response('', {status: 200}),
        async () => {throw new Error('offline');},
    ]) {
        const calls = [];
        assert.equal(await deleteListing('123', request, (...args) => calls.push(args)), false);
        assert.deepEqual(calls, [['/listings/error', {replace: true}]]);
    }
});

test('invalid delete IDs never send a request', async () => {
    const calls = [];
    await deleteListing('../123', () => assert.fail('must not request'), (...args) => calls.push(args));
    assert.deepEqual(calls, [['/listings/error', {replace: true}]]);
});

test('delete navigation waits until the request finishes', async () => {
    let complete;
    const calls = [];
    const pending = deleteListing('123', () => new Promise((resolve) => {complete = resolve;}), (...args) => calls.push(args));
    assert.deepEqual(calls, []);
    complete(new Response(null, {status: 204}));
    await pending;
    assert.deepEqual(calls, [['/listings', {replace: true}]]);
});
