import assert from 'node:assert/strict';
import {once} from 'node:events';
import {test} from 'node:test';
import express from 'express';
import {createHostRouter} from '../routes/host.js';
import {findListing, findListingPhoto} from '../services/listings.js';

const LISTING = {
    listing_id: '123', host_id: '42', name: 'Cabin', description: 'A peaceful home', amenities: null,
    street_address: '123 Main St', city: 'San Jose', state: 'CA', zip_code: '95112',
    latitude: '37.3', longitude: '-121.9', phone_number: '4085550100', email: null,
    cost_cents: '12500', max_guests: 4, check_in_time: '15:00:00', check_out_time: '11:00:00',
    approved_on: null, deleted_on: null,
};

function databaseFixture(listing = LISTING, reviews = [
    {review_id: '10', listing_id: '123', user_id: '7', rating: 5, comment: 'Great stay', created_at: '2026-11-20T10:00:00Z'},
    {review_id: '11', listing_id: '123', user_id: '8', rating: 4, comment: 'Very cozy', created_at: '2026-11-21T10:00:00Z'},
]) {
    const users = [
        {user_id: '7', name: 'Ada Lovelace'},
        {user_id: '8', name: 'Grace Hopper'},
    ];
    const tables = {
        listing: listing ? [listing] : [],
        listing_photo: [{photo_id: '7', listing_id: '123', mime_type: 'image/png', photo_data: Buffer.from('photo')}],
        booking: [{listing_id: '123', canceled_on: null}, {listing_id: '123', canceled_on: '2026-01-01'}],
        listing_availability: [{listing_id: '123', schedule_type: 'weekly', day_of_week: 1, start_time: '09:00:00', end_time: '17:00:00', is_available: 0}],
        review: reviews,
    };
    const queries = [];
    const database = (table) => {
        const query = {table, filters: [], whereInFilters: [], selected: []};
        queries.push(query);
        let countAlias = null;
        let avgAlias = null;
        let groupField = null;
        let joinedUser = false;
        let rowLimit = null;
        const result = () => {
            const base = table === 'listing_photo as photo'
                ? tables.listing_photo.flatMap((photo) => tables.listing.filter((row) => row.listing_id === photo.listing_id).map((row) => ({...row, ...photo})))
                : table === 'review' && joinedUser
                    ? tables.review.map((row) => ({...row, reviewer_name: users.find((u) => u.user_id === row.user_id)?.name ?? ''}))
                    : tables[table];
            let rows = base.filter((row) => query.filters.every(([field, value]) => {
                const actual = row[field.split('.').at(-1)];
                return value === null ? actual == null : String(actual) === String(value);
            }) && query.whereInFilters.every(([field, values]) => {
                const actual = String(row[field.split('.').at(-1)]);
                return values.map(String).includes(actual);
            }));
            if (groupField && !rows.length) return [];
            if (avgAlias || countAlias) {
                const summary = {};
                if (groupField && rows.length) summary[groupField] = rows[0][groupField];
                if (avgAlias) {
                    const [alias, col] = Object.entries(avgAlias)[0];
                    summary[alias] = String(rows.reduce((sum, r) => sum + Number(r[col]), 0) / rows.length);
                }
                if (countAlias) {
                    const [alias] = Object.entries(countAlias)[0];
                    summary[alias] = String(rows.length);
                }
                return [summary];
            }
            if (rowLimit != null) rows = rows.slice(0, rowLimit);
            return rows;
        };
        return {
            select(...columns) {query.selected = columns.flat(); return this;},
            where(fieldOrFilters, value) {
                if (typeof fieldOrFilters === 'string') query.filters.push([fieldOrFilters, value]);
                else query.filters.push(...Object.entries(fieldOrFilters));
                return this;
            },
            whereIn(field, values) {query.whereInFilters.push([field, values]); return this;},
            whereNull(field) {query.filters.push([field, null]); return this;},
            join(target) {if (target === 'app_user') joinedUser = true; return this;},
            orderBy(order) {query.order = order; return this;},
            groupBy(field) {groupField = field; return this;},
            limit(n) {rowLimit = n; return this;},
            avg(spec) {avgAlias = spec; return this;},
            count(spec) {countAlias = spec; return this;},
            async first() {return result()[0];},
            then(resolve, reject) {return Promise.resolve(result()).then(resolve, reject);},
        };
    };
    database.raw = (sql) => sql;
    return {database, queries};
}

test('host details show pending listings to owner and other hosts with server-derived ownership', async () => {
    const {database, queries} = databaseFixture();
    const owner = await findListing(database, '123', 42);
    assert.equal(owner.isOwner, true);
    assert.equal(owner.name, 'Cabin');
    assert.equal(owner.costCents, 12500);
    assert.equal(owner.timesBooked, 1);
    assert.equal(owner.address.latitude, 37.3);
    assert.deepEqual(owner.photos, [{id: '7', url: '/host/listings/123/photos/7'}]);
    assert.equal(owner.availability[0].is_available, false);
    assert.equal(owner.rating, 4.5);
    assert.equal(owner.reviewCount, 2);
    assert.deepEqual(owner.reviews, [
        {id: '10', rating: 5, comment: 'Great stay', reviewerName: 'Ada', createdAt: '2026-11-20T10:00:00.000Z'},
        {id: '11', rating: 4, comment: 'Very cozy', reviewerName: 'Grace', createdAt: '2026-11-21T10:00:00.000Z'},
    ]);
    assert.equal('host_id' in owner, false);
    assert.equal('photo_data' in owner, false);
    assert.equal((await findListing(database, '123', 99)).isOwner, false);
    assert.equal((await findListing(database, '123', null)).isOwner, false);
    assert.deepEqual(queries[0].filters, [['listing_id', '123'], ['deleted_on', null]]);
    assert.deepEqual(queries[1].order, [{column: 'display_order'}, {column: 'photo_id'}]);
});

test('host details return empty reviews and null rating when a listing has no reviews', async () => {
    const {database} = databaseFixture(LISTING, []);
    const owner = await findListing(database, '123', 42);
    assert.equal(owner.rating, null);
    assert.equal(owner.reviewCount, 0);
    assert.deepEqual(owner.reviews, []);
});

test('host details hide missing and soft-deleted listings without loading their child data', async () => {
    for (const listing of [null, {...LISTING, deleted_on: '2026-11-01'}]) {
        const {database, queries} = databaseFixture(listing);
        assert.equal(await findListing(database, '123', 42), null);
        assert.equal(queries.length, 1);
    }
});

test('host photo lookup includes pending listings but binds the photo to a non-deleted listing', async () => {
    const {database, queries} = databaseFixture();
    assert.equal((await findListingPhoto(database, '123', '7')).mime_type, 'image/png');
    assert.equal(await findListingPhoto(database, '999', '7'), undefined);
    assert.deepEqual(queries[0].filters, [['photo.photo_id', '7'], ['photo.listing_id', '123'], ['listing.deleted_on', null]]);
    const deleted = databaseFixture({...LISTING, deleted_on: '2026-11-01'});
    assert.equal(await findListingPhoto(deleted.database, '123', '7'), undefined);
});

async function routeFixture(t, {missing = false, fail = false, type = 'image/png', realAuth = false} = {}) {
    const calls = [];
    const listings = {
        async findListing(db, id, viewer) {
            calls.push({id, viewer});
            if (fail) throw new Error('Private SQL');
            return missing ? null : {id, isOwner: viewer === 42};
        },
        async findListingPhoto(db, listingId, photoId) {
            calls.push({listingId, photoId});
            if (fail) throw new Error('Private SQL');
            return missing ? null : {mime_type: type, photo_data: Buffer.from('image bytes')};
        },
    };
    const authenticate = (req, res, next) => {
        const role = req.headers['x-role'];
        if (role !== 'host') return res.status(403).json({success: false});
        req.user = {userId: Number(req.headers['x-user'] || 42)};
        next();
    };
    const app = express();
    app.use('/host', createHostRouter({database: {}, authenticate: realAuth ? undefined : authenticate, listings}));
    // Keep expected failure tests quiet while checking the public response.
    app.use((error, req, res, next) => { // eslint-disable-line no-unused-vars
        res.status(error.status || 500).json({success: false, message: error.message});
    });
    const server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    t.after(() => new Promise((resolve) => {server.closeAllConnections(); server.close(resolve);}));
    const request = (path = '/listings/123', headers = {'x-role': 'host'}) => fetch(`http://127.0.0.1:${server.address().port}/host${path}`, {headers});
    return {request, calls};
}

test('details route passes the authenticated viewer identity for owners and other hosts', async (t) => {
    const {request, calls} = await routeFixture(t);
    const owner = await request();
    assert.equal(owner.status, 200);
    assert.equal(owner.headers.get('cache-control'), 'private, no-store');
    assert.equal((await owner.json()).listing.isOwner, true);
    assert.equal((await (await request('/listings/123', {'x-role': 'host', 'x-user': '99'})).json()).listing.isOwner, false);
    assert.deepEqual(calls, [{id: '123', viewer: 42}, {id: '123', viewer: 99}]);
});

test('details and photos reject non-host roles before lookup', async (t) => {
    const {request, calls} = await routeFixture(t);
    for (const role of ['customer', 'admin', '']) {
        for (const path of ['/listings/123', '/listings/123/photos/7']) assert.equal((await request(path, {'x-role': role})).status, 403);
    }
    assert.equal(calls.length, 0);
});

test('real auth rejects unauthenticated details and photo reads', async (t) => {
    const {request, calls} = await routeFixture(t, {realAuth: true});
    for (const path of ['/listings/123', '/listings/123/photos/7']) assert.equal((await request(path, {})).status, 401);
    assert.equal(calls.length, 0);
});

test('malformed and overflowing IDs return 404 without lookup', async (t) => {
    const {request, calls} = await routeFixture(t);
    for (const id of ['0', '-1', 'abc', '18446744073709551616']) {
        assert.equal((await request(`/listings/${id}`)).status, 404);
        assert.equal((await request(`/listings/123/photos/${id}`)).status, 404);
    }
    assert.equal(calls.length, 0);
});

test('missing listings and photos return 404', async (t) => {
    const {request} = await routeFixture(t, {missing: true});
    assert.equal((await request()).status, 404);
    assert.equal((await request('/listings/123/photos/7')).status, 404);
});

test('photo endpoint serves binary bytes with safe private headers', async (t) => {
    const {request} = await routeFixture(t);
    const response = await request('/listings/123/photos/7');
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('content-type'), 'image/png');
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(await response.text(), 'image bytes');
    const unsafe = await routeFixture(t, {type: 'text/html'});
    assert.equal((await unsafe.request('/listings/123/photos/7')).status, 404);
});

test('read failures do not expose SQL or connection details', async (t) => {
    const {request} = await routeFixture(t, {fail: true});
    for (const path of ['/listings/123', '/listings/123/photos/7']) {
        const response = await request(path);
        assert.equal(response.status, 500);
        assert.doesNotMatch(await response.text(), /Private SQL/);
    }
});
