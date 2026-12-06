import assert from 'node:assert/strict';
import {once} from 'node:events';
import {test} from 'node:test';
import express from 'express';
import {createHostRouter} from '../routes/host.js';
import errorHandler from '../middlewares/error-handler.js';
import {submitListing} from '../../frontend/src/pages/listings/submit-listing.js';
import {buildListingInput, createListingValues} from '../../frontend/src/pages/listings/listing-form.js';

function memoryDatabase({failPhotos = false} = {}) {
    const rows = [];
    let transactions = 0;
    return {
        rows,
        get transactions() {return transactions;},
        async transaction(callback) {
            transactions++;
            const pending = [];
            const transaction = (table) => ({insert: async (data) => {
                if (table === 'listing_photo' && failPhotos) throw new Error('Private SQL or connection details');
                pending.push({table, data});
                return [table === 'listing' ? 123 : 456];
            }});
            const result = await callback(transaction);
            rows.push(...pending);
            return result;
        },
    };
}

async function fixture(t, options = {}) {
    const database = memoryDatabase(options);
    const authenticate = (req, res, next) => {
        if (req.headers.authorization !== 'Bearer test-host') return res.status(403).json({success: false});
        req.user = {userId: 42, role: 'host'};
        next();
    };
    const app = express();
    app.use('/host', createHostRouter({database, authenticate: options.realAuth ? undefined : authenticate}));
    app.use(errorHandler);
    const server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    t.after(() => new Promise((resolve) => {server.closeAllConnections(); server.close(resolve);}));
    const url = `http://127.0.0.1:${server.address().port}/host/listings`;
    const request = (_, options) => fetch(url, {...options, headers: {Authorization: 'Bearer test-host', ...options.headers}});
    return {url, database, request};
}

function formValues(overrides = {}) {
    return {
        ...createListingValues(), name: 'Cabin', description: 'A peaceful retreat.', cost: '125.99',
        max_guests: '4', street_address: '123 Main St', city: 'San Jose', state: 'CA', zip_code: '95112',
        phone_number: '+1 (408) 555-0123', check_in_time: '15:00', check_out_time: '11:00', ...overrides,
    };
}

test('frontend multipart request creates a pending listing and returns its route ID', async (t) => {
    const {database, request} = await fixture(t);
    const id = await submitListing(formValues(), request);
    assert.equal(id, '123');
    assert.equal(database.transactions, 1);
    assert.equal(database.rows.length, 1);
    assert.equal(database.rows[0].data.host_id, 42);
    assert.equal(database.rows[0].data.cost_cents, 12599);
    assert.equal(database.rows[0].data.check_in_time, '15:00:00');
    assert.equal(database.rows[0].data.approved_on, null);
    assert.equal(database.rows[0].data.deleted_on, null);
});

test('frontend multipart creation expands multiple weekdays into normalized rows on the new listing', async (t) => {
    const {database, request} = await fixture(t);
    await submitListing(formValues({availability: [{schedule_type: 'weekly', days_of_week: ['1', '3', '5'], availability_date: '', start_time: '09:00', end_time: '17:00', is_available: true}]}), request);
    const calendar = database.rows.find((row) => row.table === 'listing_availability').data;
    assert.deepEqual(calendar, [1, 3, 5].map((day_of_week) => ({listing_id: 123, schedule_type: 'weekly', day_of_week, availability_date: null, start_time: '09:00:00', end_time: '17:00:00', is_available: true})));
    assert.equal(database.rows[0].data.availability, undefined);
    assert.equal(database.rows[0].data.approved_on, null);
});

test('creation API rejects forged calendar ownership before starting a transaction', async (t) => {
    const {database, request} = await fixture(t);
    const body = new FormData();
    const {listing} = buildListingInput(formValues());
    body.append('listing', JSON.stringify({...listing, availability: [{schedule_type: 'weekly', day_of_week: 1, availability_date: null, start_time: '09:00', end_time: '17:00', is_available: true, listing_id: 999}]}));
    const response = await request(null, {method: 'POST', body});
    assert.equal(response.status, 400);
    assert.ok((await response.json()).errors['availability.0']);
    assert.equal(database.transactions, 0);
});

test('multipart photos persist their actual binary data in the same transaction', async (t) => {
    const {database, request} = await fixture(t);
    const bytes = Buffer.from('ffd8ffe000ffd9', 'hex');
    const photo = new File([bytes], 'cabin.jpg', {type: 'image/jpeg'});
    await submitListing(formValues({photos: [photo, photo]}), request);
    assert.equal(database.transactions, 1);
    assert.equal(database.rows.length, 3);
    assert.equal(database.rows[1].table, 'listing_photo');
    assert.deepEqual(database.rows[1].data.photo_data, bytes);
    assert.equal(database.rows[1].data.listing_id, 123);
    assert.equal(database.rows[2].data.display_order, 2);
});

test('accepts the full 10-photo limit with listing metadata', async (t) => {
    const {database, request} = await fixture(t);
    const photo = new File([Buffer.from('ffd8ffe000ffd9', 'hex')], 'cabin.jpg', {type: 'image/jpeg'});
    await submitListing(formValues({photos: Array.from({length: 10}, () => photo)}), request);
    assert.equal(database.rows.length, 11);
    assert.equal(database.rows.at(-1).data.display_order, 10);
});

test('accepts a photo exactly at the frontend 5 MB limit', async (t) => {
    const {database, request} = await fixture(t);
    const bytes = Buffer.alloc(5 * 1024 * 1024);
    Buffer.from('ffd8ff', 'hex').copy(bytes);
    const photo = new File([bytes], 'cabin.jpg', {type: 'image/jpeg'});
    await submitListing(formValues({photos: [photo]}), request);
    assert.equal(database.rows[1].data.photo_data.length, bytes.length);
});

test('failed photo persistence does not commit the listing or return success', async (t) => {
    const {database, request} = await fixture(t, {failPhotos: true});
    const photo = new File([Buffer.from('ffd8ffe000ffd9', 'hex')], 'cabin.jpg', {type: 'image/jpeg'});
    await assert.rejects(submitListing(formValues({photos: [photo]}), request), /could not be saved/);
    assert.equal(database.rows.length, 0);
});

test('real auth middleware rejects a request without a token before upload or database work', async (t) => {
    const {url, database} = await fixture(t, {realAuth: true});
    const response = await fetch(url, {method: 'POST', body: new FormData()});
    assert.equal(response.status, 401);
    assert.equal(database.transactions, 0);
});

test('client cannot assign ownership, approval, or deletion state', async (t) => {
    const {database, request} = await fixture(t);
    const body = new FormData();
    body.append('listing', JSON.stringify({...buildListingInput(formValues()).listing, host_id: 999, approved_on: '2026-01-01', deleted_on: '2026-01-02'}));
    assert.equal((await request('', {method: 'POST', body})).status, 201);
    assert.equal(database.rows[0].data.host_id, 42);
    assert.equal(database.rows[0].data.approved_on, null);
    assert.equal(database.rows[0].data.deleted_on, null);
});

test('server rejects invalid listing data without starting a transaction', async (t) => {
    const {database, request} = await fixture(t);
    for (const listing of ['broken JSON', '{}', '[]']) {
        const body = new FormData();
        body.append('listing', listing);
        assert.equal((await request('', {method: 'POST', body})).status, 400);
    }
    assert.equal(database.transactions, 0);
});

test('rejects unexpected multipart file fields and unsupported content types', async (t) => {
    const {database, request} = await fixture(t);
    const body = new FormData();
    body.append('unexpected', new Blob(['file']), 'wrong.txt');
    assert.equal((await request('', {method: 'POST', body})).status, 400);
    assert.equal((await request('', {method: 'POST', body: '{}', headers: {'Content-Type': 'application/json'}})).status, 415);
    assert.equal(database.transactions, 0);
});

test('enforces multipart photo size and count limits before inserting data', async (t) => {
    const {database, request} = await fixture(t);
    const oversized = new FormData();
    oversized.append('photos', new Blob([new Uint8Array(5 * 1024 * 1024 + 1)]), 'huge.jpg');
    assert.equal((await request('', {method: 'POST', body: oversized})).status, 413);
    const many = new FormData();
    for (let i = 0; i < 11; i++) many.append('photos', new Blob(['small']), `${i}.jpg`);
    assert.equal((await request('', {method: 'POST', body: many})).status, 400);
    assert.equal(database.transactions, 0);
});
