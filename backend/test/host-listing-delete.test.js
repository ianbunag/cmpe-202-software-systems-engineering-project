import assert from 'node:assert/strict';
import {once} from 'node:events';
import {test} from 'node:test';
import express from 'express';
import {createHostRouter} from '../routes/host.js';
import {deleteListing, findListing, getListingForEdit} from '../services/listings.js';

function memoryDatabase({fail = false} = {}) {
    const listing = {listing_id: '123', host_id: '42', name: 'Cabin', approved_on: '2026-01-01', deleted_on: null};
    const history = {booking: [{listing_id: '123'}], listing_photo: [{listing_id: '123'}], listing_availability: [{listing_id: '123'}]};
    const updates = [];
    const database = (table) => {
        assert.equal(table, 'listing', 'deletion must not modify child/history tables');
        const filters = [];
        const matches = () => filters.every(([key, value]) => value === null ? listing[key] == null : String(listing[key]) === String(value));
        return {
            select() {return this;},
            where(values) {filters.push(...Object.entries(values)); return this;},
            whereNull(key) {filters.push([key, null]); return this;},
            async first() {return matches() ? {...listing} : undefined;},
            async update(values) {
                updates.push({filters, values});
                if (fail) throw new Error('Private SQL credentials');
                if (!matches()) return 0;
                Object.assign(listing, values);
                return 1;
            },
        };
    };
    database.fn = {now: () => '2026-11-16 12:00:00'};
    return {database, listing, history, updates};
}

test('deletion atomically scopes the update to its current owner and preserves history', async () => {
    const state = memoryDatabase();
    await deleteListing(state.database, '123', 42);
    assert.equal(state.listing.deleted_on, '2026-11-16 12:00:00');
    assert.equal(state.listing.updated_at, state.listing.deleted_on);
    assert.equal(state.listing.host_id, '42');
    assert.equal(state.listing.approved_on, '2026-01-01');
    assert.deepEqual(state.updates[0].filters, [['listing_id', '123'], ['host_id', 42], ['deleted_on', null]]);
    assert.equal(state.listing.deleted_by_role, 'host');
    assert.deepEqual(Object.keys(state.updates[0].values).sort(), ['deleted_by_role', 'deleted_on', 'updated_at']);
    assert.equal(state.history.booking.length, 1);
    assert.equal(state.history.listing_photo.length, 1);
    assert.equal(state.history.listing_availability.length, 1);
    assert.equal(await findListing(state.database, '123', 42), null);
    await assert.rejects(getListingForEdit(state.database, '123', 42), {status: 404});
});

test('other owners, missing listings, missing identity and already deleted rows are not deleted', async () => {
    const state = memoryDatabase();
    await assert.rejects(deleteListing(state.database, '123', 99));
    await assert.rejects(deleteListing(state.database, '999', 42));
    await assert.rejects(deleteListing(state.database, '123', null));
    assert.equal(state.listing.deleted_on, null);
    await deleteListing(state.database, '123', 42);
    await assert.rejects(deleteListing(state.database, '123', 42));
});

test('concurrent confirmations can only remove the active row once', async () => {
    const state = memoryDatabase();
    const results = await Promise.allSettled([deleteListing(state.database, '123', 42), deleteListing(state.database, '123', 42)]);
    assert.deepEqual(results.map(({status}) => status).sort(), ['fulfilled', 'rejected']);
});

async function fixture(t, {realAuth = false, ...options} = {}) {
    const state = memoryDatabase(options);
    const authenticate = (req, res, next) => {
        if (req.headers['x-role'] !== 'host') return res.status(403).json({success: false});
        req.user = {userId: req.headers['x-user'] || 42};
        next();
    };
    const app = express();
    app.use(express.json());
    app.use('/host', createHostRouter({database: state.database, authenticate: realAuth ? undefined : authenticate}));
    const server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    t.after(() => new Promise((resolve) => {server.closeAllConnections(); server.close(resolve);}));
    const request = (id = '123', options = {}) => fetch(`http://127.0.0.1:${server.address().port}/host/listings/${id}`, {
        ...options, method: 'DELETE', headers: {'x-role': 'host', ...options.headers},
    });
    return {...state, request};
}

test('owner deletion responds with an empty 204 and repeat requests fail with 403', async (t) => {
    const {request, listing} = await fixture(t);
    const response = await request();
    assert.equal(response.status, 204);
    assert.equal(await response.text(), '');
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
    assert.ok(listing.deleted_on);
    assert.equal((await request()).status, 403);
});

test('another host cannot delete by forging body ownership', async (t) => {
    const {request, listing} = await fixture(t);
    const response = await request('123', {headers: {'x-user': '99', 'Content-Type': 'application/json'}, body: JSON.stringify({host_id: 42})});
    assert.equal(response.status, 403);
    assert.equal(listing.deleted_on, null);
});

test('non-host roles and invalid/missing IDs fail with 403 without changing the row', async (t) => {
    const {request, listing, updates} = await fixture(t);
    for (const role of ['customer', 'admin', '']) assert.equal((await request('123', {headers: {'x-role': role}})).status, 403);
    assert.equal(updates.length, 0);
    for (const id of ['0', '-1', 'abc', '18446744073709551616', '999']) assert.equal((await request(id)).status, 403);
    assert.equal(listing.deleted_on, null);
});

test('missing or invalid authentication returns the deletion-specific 403', async (t) => {
    const {request, updates} = await fixture(t, {realAuth: true});
    assert.equal((await request()).status, 403);
    assert.equal((await request('123', {headers: {Authorization: 'Bearer malformed'}})).status, 403);
    assert.equal(updates.length, 0);
});

test('database failures follow the 403 contract without leaking private details', async (t) => {
    const {request, listing} = await fixture(t, {fail: true});
    const response = await request();
    assert.equal(response.status, 403);
    assert.doesNotMatch(await response.text(), /Private SQL|credentials/);
    assert.equal(listing.deleted_on, null);
});
