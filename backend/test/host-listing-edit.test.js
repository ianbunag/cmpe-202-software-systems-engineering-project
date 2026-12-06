import assert from 'node:assert/strict';
import {once} from 'node:events';
import {test} from 'node:test';
import express from 'express';
import {createHostRouter} from '../routes/host.js';
import {getListingForEdit, updateListing} from '../services/listings.js';
import {submitListing} from '../../frontend/src/pages/listings/submit-listing.js';
import {loadListingForEdit} from '../../frontend/src/pages/listings/edit-listing.js';

const ORIGINAL = {
    listing_id: '123', host_id: 42, name: 'Cabin', description: 'A quiet cabin', amenities: 'Wi-Fi',
    street_address: '123 Main St', city: 'San Jose', state: 'CA', zip_code: '95112',
    latitude: '37.123456', longitude: '-121.123456', place_id: 'google-place',
    phone_number: '4085550100', email: 'host@example.com', cost_cents: 12599, max_guests: 4,
    check_in_time: '15:00:00', check_out_time: '11:00:00', operating_hours_start: null, operating_hours_end: null,
    approved_on: '2026-01-01', deleted_on: null,
};
const PHOTO = {photo_id: 7, listing_id: '123', original_filename: 'home.jpg', mime_type: 'image/jpeg', photo_data: Buffer.from('ffd8ffe000ffd9', 'hex'), display_order: 1};
const SCHEDULE = {listing_id: '123', schedule_type: 'weekly', day_of_week: 1, availability_date: null, start_time: '09:00:00', end_time: '17:00:00', is_available: true};

function memoryDatabase({failPhotos = false, failAvailability = false, listing = ORIGINAL} = {}) {
    let tables = {listing: listing ? [{...listing}] : [], listing_photo: [{...PHOTO}], booking: [{listing_id: '123'}], listing_availability: [{...SCHEDULE}]};
    const events = [];
    const build = (state) => {
        const db = (table) => {
            const filters = [];
            let columns;
            const matches = (row) => filters.every(([key, value]) => value === null ? row[key] == null : String(row[key]) === String(value));
            const result = () => state[table].filter(matches).map((row) => columns
                ? Object.fromEntries(columns.map((key) => key.includes('DATE_FORMAT') ? ['availability_date', row.availability_date] : [key, row[key]])) : {...row});
            return {
                select(...names) {columns = names.flat(); return this;},
                where(values) {filters.push(...Object.entries(values)); return this;},
                whereNull(key) {filters.push([key, null]); return this;},
                forUpdate() {events.push('lock'); return this;},
                orderBy() {return this;},
                async first() {return result()[0];},
                then(resolve, reject) {return Promise.resolve(result()).then(resolve, reject);},
                async update(values) {events.push('update'); state[table].filter(matches).forEach((row) => Object.assign(row, values)); return 1;},
                async del() {events.push('delete photos'); state[table] = state[table].filter((row) => !matches(row));},
                async insert(values) {
                    if (table === 'listing_photo' && failPhotos) throw new Error('Private SQL failure');
                    if (table === 'listing_availability' && failAvailability) throw new Error('Private schedule failure');
                    const rows = Array.isArray(values) ? values : [values];
                    const id = table === 'listing' ? '456' : 8;
                    state[table].push(...rows.map((row) => ({[table === 'listing' ? 'listing_id' : 'photo_id']: id, ...row})));
                    return [id];
                },
            };
        };
        db.fn = {now: () => 'CURRENT_TIMESTAMP'};
        db.raw = (sql) => sql;
        return db;
    };
    const database = (...args) => build(tables)(...args);
    database.raw = (sql) => sql;
    database.transaction = async (callback) => {
        const pending = Object.fromEntries(Object.entries(tables).map(([name, rows]) => [name, rows.map((row) => ({...row}))]));
        const value = await callback(build(pending));
        tables = pending;
        return value;
    };
    return {database, events, get tables() {return tables;}};
}

test('edit loading requires ownership and returns all form fields with photo metadata, not BLOBs', async () => {
    const {database} = memoryDatabase();
    const data = await getListingForEdit(database, '123', '42');
    assert.equal(data.listing.place_id, 'google-place');
    assert.equal(data.listing.cost_cents, 12599);
    assert.equal(data.listing.host_id, undefined);
    assert.equal(data.photos[0].photo_data, undefined);
    assert.equal(data.photos[0].original_filename, 'home.jpg');
    assert.equal(data.photos[0].url, '/host/listings/123/photos/7');
    assert.equal(data.availability[0].start_time, '09:00:00');
    assert.equal(data.availability[0].listing_id, undefined);
    await assert.rejects(getListingForEdit(database, '123', 99), {status: 403});
    await assert.rejects(getListingForEdit(database, '123', null), {status: 403});
});

test('updates lock and recheck the owner, replace photos, and preserve relationships and protected fields', async () => {
    const state = memoryDatabase();
    await updateListing(state.database, '123', 42, {listing: {name: 'Updated cabin'}, photos: [{...PHOTO, photo_id: undefined}]});
    assert.equal(state.tables.listing[0].name, 'Updated cabin');
    assert.equal(state.tables.listing[0].host_id, 42);
    assert.equal(state.tables.listing[0].approved_on, ORIGINAL.approved_on);
    assert.equal(state.tables.listing_photo.length, 1);
    assert.equal(state.tables.booking.length, 1);
    assert.equal(state.tables.listing_availability.length, 1);
    assert.deepEqual(state.events.slice(0, 2), ['lock', 'update']);
});

test('failed photo replacement rolls back the field update and photo deletion', async () => {
    const state = memoryDatabase({failPhotos: true});
    await assert.rejects(updateListing(state.database, '123', 42, {listing: {name: 'Changed'}, photos: [PHOTO]}));
    assert.equal(state.tables.listing[0].name, 'Cabin');
    assert.deepEqual(state.tables.listing_photo, [PHOTO]);
});

test('explicit schedules replace only this listing calendar, empty closes it, and omitted preserves it', async () => {
    const state = memoryDatabase();
    await updateListing(state.database, '123', 42, {listing: {name: 'Changed'}, photos: [], availability: [{...SCHEDULE, day_of_week: 2}]});
    assert.equal(state.tables.listing_availability[0].day_of_week, 2);
    assert.equal(state.tables.booking.length, 1);
    await updateListing(state.database, '123', 42, {listing: {}, photos: []});
    assert.equal(state.tables.listing_availability.length, 1);
    await updateListing(state.database, '123', 42, {listing: {}, photos: [], availability: []});
    assert.equal(state.tables.listing_availability.length, 0);
    assert.equal(state.tables.booking.length, 1);
});

test('schedule failure rolls back property, photos, and the old calendar together', async () => {
    const state = memoryDatabase({failAvailability: true});
    await assert.rejects(updateListing(state.database, '123', 42, {listing: {name: 'Changed'}, photos: [], availability: [SCHEDULE]}));
    assert.equal(state.tables.listing[0].name, 'Cabin');
    assert.deepEqual(state.tables.listing_photo, [PHOTO]);
    assert.deepEqual(state.tables.listing_availability, [SCHEDULE]);
});

test('non-owners cannot update even when bypassing the route or an earlier owner check', async () => {
    const state = memoryDatabase();
    await assert.rejects(updateListing(state.database, '123', 99, {listing: {name: 'Changed'}, photos: []}), {status: 403});
    assert.equal(state.tables.listing[0].name, 'Cabin');
    assert.equal(state.events.includes('update'), false);
});

test('missing and deleted listings cannot be loaded or updated', async () => {
    for (const listing of [null, {...ORIGINAL, deleted_on: '2026-11-01'}]) {
        const {database} = memoryDatabase({listing});
        await assert.rejects(getListingForEdit(database, '123', 42), {status: 404});
        await assert.rejects(updateListing(database, '123', 42, {listing: {name: 'Changed'}, photos: []}), {status: 404});
    }
});

async function fixture(t, options = {}) {
    const state = memoryDatabase(options);
    const authenticate = (req, res, next) => {
        if (req.headers['x-role'] !== 'host') return res.status(403).json({success: false});
        req.user = {userId: Number(req.headers['x-user'] || 42)};
        next();
    };
    const app = express();
    app.use('/host', createHostRouter({database: state.database, authenticate}));
    // Fetch stored photo bytes without exercising the separately tested read service.
    app.use((error, req, res, next) => { // eslint-disable-line no-unused-vars
        res.status(error.status || 500).json({message: error.message});
    });
    const server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    t.after(() => new Promise((resolve) => {server.closeAllConnections(); server.close(resolve);}));
    const request = (path, init = {}) => fetch(`http://127.0.0.1:${server.address().port}${path}`, {
        ...init, headers: {'x-role': 'host', ...init.headers},
    });
    return {state, request};
}

function payload(overrides = {}) {
    const {host_id, approved_on, deleted_on, listing_id, ...listing} = ORIGINAL; // eslint-disable-line no-unused-vars
    const body = new FormData();
    body.append('listing', JSON.stringify({...listing, latitude: Number(listing.latitude), longitude: Number(listing.longitude), ...overrides}));
    return body;
}

test('owner edit API returns prefill data and the update validates and ignores protected inputs', async (t) => {
    const {state, request} = await fixture(t);
    const response = await request('/host/listings/123/edit');
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
    assert.equal((await response.json()).listing.name, 'Cabin');
    const saved = await request('/host/listings/123', {method: 'PUT', body: payload({name: 'New name', host_id: 99, approved_on: null})});
    assert.equal(saved.status, 200);
    assert.deepEqual(await saved.json(), {success: true, listingId: '123'});
    assert.equal(state.tables.listing[0].name, 'New name');
    assert.equal(state.tables.listing[0].host_id, 42);
    assert.equal(state.tables.listing[0].approved_on, ORIGINAL.approved_on);
    assert.equal(state.tables.listing_photo.length, 0);
});

test('other hosts receive a real 403 before loading edit data or parsing an update upload', async (t) => {
    const {state, request} = await fixture(t);
    assert.equal((await request('/host/listings/123/edit', {headers: {'x-user': '99'}})).status, 403);
    assert.equal((await request('/host/listings/123', {method: 'PUT', headers: {'x-user': '99'}, body: 'not multipart'})).status, 403);
    assert.equal(state.tables.listing[0].name, 'Cabin');
});

test('non-host roles are forbidden from both edit endpoints', async (t) => {
    const {request} = await fixture(t);
    for (const role of ['customer', 'admin', '']) {
        for (const [path, method] of [['/host/listings/123/edit', 'GET'], ['/host/listings/123', 'PUT']]) {
            assert.equal((await request(path, {method, headers: {'x-role': role}})).status, 403);
        }
    }
});

test('invalid fields, malformed content, invalid ids and excess photos do not update data', async (t) => {
    const {state, request} = await fixture(t);
    assert.equal((await request('/host/listings/abc/edit')).status, 404);
    assert.equal((await request('/host/listings/abc', {method: 'PUT'})).status, 404);
    assert.equal((await request('/host/listings/123', {method: 'PUT', body: 'wrong type'})).status, 415);
    assert.equal((await request('/host/listings/123', {method: 'PUT', body: payload({name: ' '})})).status, 400);
    const many = payload();
    for (let i = 0; i < 11; i++) many.append('photos', new Blob([PHOTO.photo_data], {type: PHOTO.mime_type}), 'photo.jpg');
    assert.equal((await request('/host/listings/123', {method: 'PUT', body: many})).status, 400);
    assert.equal(state.tables.listing[0].name, 'Cabin');
    assert.deepEqual(state.tables.listing_photo, [PHOTO]);
});

test('frontend multipart edit and create-as-new preserve photo bytes without mutating the source on copy', async (t) => {
    const {state, request} = await fixture(t);
    const loadRequest = (path) => path.includes('/photos/')
        ? Promise.resolve(new Response(PHOTO.photo_data, {headers: {'Content-Type': PHOTO.mime_type}})) : request(path);
    const values = await loadListingForEdit('123', loadRequest);
    assert.equal(values.photos[0].name, 'home.jpg');
    const copiedId = await submitListing({...values, name: 'Copied cabin'}, request);
    assert.equal(copiedId, '456');
    assert.equal(state.tables.listing[0].name, 'Cabin');
    assert.equal(state.tables.listing[1].name, 'Copied cabin');
    assert.equal(state.tables.listing[1].approved_on, null);
    assert.equal(state.tables.listing_availability.find((row) => row.listing_id === '456').start_time, SCHEDULE.start_time);
    const savedId = await submitListing({...values, name: 'Edited cabin'}, request, {listingId: '123'});
    assert.equal(savedId, '123');
    assert.equal(state.tables.listing[0].name, 'Edited cabin');
    assert.deepEqual(state.tables.listing_photo.find((photo) => photo.listing_id === '123').photo_data, PHOTO.photo_data);
    assert.equal(state.tables.booking.length, 1);
});

test('invalid/forged calendar rows are rejected before replacing any owned data', async (t) => {
    const {state, request} = await fixture(t);
    for (const change of [{listing_id: '999'}, {start_time: '18:00', end_time: '10:00'}, {schedule_type: 'date_override', day_of_week: null, availability_date: '2026-02-30'}]) {
        const {listing_id, ...schedule} = SCHEDULE; // eslint-disable-line no-unused-vars
        const response = await request('/host/listings/123', {method: 'PUT', body: payload({name: 'Do not save', availability: [{...schedule, ...change}]})});
        assert.equal(response.status, 400);
    }
    assert.equal(state.tables.listing[0].name, 'Cabin');
    assert.deepEqual(state.tables.listing_availability, [SCHEDULE]);
});
