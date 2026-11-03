import assert from 'node:assert/strict';
import {once} from 'node:events';
import {test} from 'node:test';
import express from 'express';
import errorHandler from '../middlewares/error-handler.js';
import {createCustomerRouter} from '../routes/customer.js';

const PNG = Buffer.from('89504e470d0a1a0a', 'hex');

async function fixture(t, rentals = {}) {
    const calls = [];
    const authenticate = (req, res, next) => {
        if (req.headers.authorization !== 'Bearer test-customer') return res.status(403).json({success: false});
        req.user = {userId: 7, role: 'customer'};
        next();
    };
    const app = express();
    app.use('/customer', createCustomerRouter({
        database: {},
        authenticate,
        today: () => new Date('2026-11-01T12:00:00Z'),
        rentals: {
            searchRentals: async (database, search) => {
                calls.push(search);
                return [{id: '1', name: 'Loft'}];
            },
            findRentalPhoto: async () => null,
            ...rentals,
        },
    }));
    app.use(errorHandler);
    const server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    t.after(() => new Promise((resolve) => {server.closeAllConnections(); server.close(resolve);}));
    const base = `http://127.0.0.1:${server.address().port}/customer`;
    const request = (path, token = 'test-customer') => fetch(`${base}${path}`, {headers: {Authorization: `Bearer ${token}`}});
    return {request, calls};
}

test('returns rentals for a valid search', async (t) => {
    const {request, calls} = await fixture(t);
    const response = await request('/rentals?checkInDate=2026-11-10&nights=2&guests=3&city=San%20Jose');
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.success, true);
    assert.deepEqual(body.rentals, [{id: '1', name: 'Loft'}]);
    assert.equal(calls[0].checkOutDate, '2026-11-12');
    assert.equal(calls[0].city, 'San Jose');
});

test('rejects stays over 14 nights before querying', async (t) => {
    const {request, calls} = await fixture(t);
    const response = await request('/rentals?checkInDate=2026-11-10&nights=15&guests=1');
    assert.equal(response.status, 400);
    const body = await response.json();
    assert.ok(body.errors.nights);
    assert.equal(calls.length, 0);
});

test('requires customer authentication', async (t) => {
    const {request} = await fixture(t);
    const response = await request('/rentals?checkInDate=2026-11-10&nights=2&guests=1', 'someone-else');
    assert.equal(response.status, 403);
});

test('hides database failures from the client', async (t) => {
    const {request} = await fixture(t, {searchRentals: async () => {throw new Error('SELECT secret FROM listing');}});
    t.mock.method(console, 'error', () => {});
    const response = await request('/rentals?checkInDate=2026-11-10&nights=2&guests=1');
    assert.equal(response.status, 500);
    assert.doesNotMatch(await response.text(), /secret/);
});

test('serves photos of visible listings with safe headers', async (t) => {
    const {request} = await fixture(t, {
        findRentalPhoto: async (database, listingId, photoId) => (listingId === '4' && photoId === '9'
            ? {mime_type: 'image/png', photo_data: PNG}
            : null),
    });
    const response = await request('/rentals/4/photos/9');
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('content-type'), 'image/png');
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), PNG);

    assert.equal((await request('/rentals/4/photos/10')).status, 404);
    assert.equal((await request('/rentals/abc/photos/9')).status, 404);
});

test('refuses to serve unexpected photo types', async (t) => {
    const {request} = await fixture(t, {findRentalPhoto: async () => ({mime_type: 'text/html', photo_data: Buffer.from('<script>')})});
    assert.equal((await request('/rentals/4/photos/9')).status, 404);
});
