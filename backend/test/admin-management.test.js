import assert from 'node:assert/strict';
import {once} from 'node:events';
import {test} from 'node:test';
import express from 'express';
import errorHandler from '../middlewares/error-handler.js';
import {createAdminRouter} from '../routes/admin.js';
import {cancelBooking, listBookings} from '../services/bookings.js';
import {deriveListingStatus, findAllListings, removeListing, shapeManagedListing} from '../services/management.js';

function row(overrides = {}) {
    return {
        listing_id: 1,
        host_id: 7,
        host_name: 'Dana Lee',
        host_email: 'dana@example.com',
        name: 'Sunny Loft',
        description: 'Bright downtown loft.',
        amenities: 'WiFi, Kitchen',
        street_address: '100 Main St',
        city: 'San Jose',
        state: 'CA',
        zip_code: '95112',
        phone_number: '+1 (408) 555-0100',
        email: 'loft@example.com',
        check_in_time: '15:00:00',
        check_out_time: '11:00:00',
        operating_hours_start: '08:00:00',
        operating_hours_end: '20:00:00',
        cost_cents: 15000,
        max_guests: 4,
        approved_on: new Date('2026-11-02T12:00:00Z'),
        deleted_on: null,
        created_at: new Date('2026-11-01T10:30:00Z'),
        updated_at: new Date('2026-11-02T12:00:00Z'),
        ...overrides,
    };
}

function createFakeDatabase({listings = [], photos = [], updateCount = 0, existing = undefined} = {}) {
    const calls = [];
    const database = (table) => {
        const builder = {
            table,
            calls,
            then: (resolve, reject) => Promise.resolve(table === 'listing' ? listings : photos).then(resolve, reject),
            update: async (values) => {
                calls.push({table, method: 'update', args: [values]});
                return updateCount;
            },
            first: async (...args) => {
                calls.push({table, method: 'first', args});
                return existing;
            },
        };
        for (const method of ['join', 'select', 'where', 'whereNull', 'whereIn', 'orderBy']) {
            builder[method] = (...args) => {
                calls.push({table, method, args});
                return builder;
            };
        }
        return builder;
    };
    database.fn = {now: () => 'NOW()'};
    database.calls = calls;
    return database;
}

/**
 * In-memory database that supports both `removeListing` and `bookings.js` (`listBookings`, `cancelBooking`)
 * so we can verify that soft-deleting a listing leaves active bookings fetch-able and manageable.
 */
function createInMemoryBookingDb() {
    const state = {
        listings: [
            {
                listing_id: 10,
                host_id: 7,
                name: 'Bayview Villa',
                city: 'San Francisco',
                state: 'CA',
                approved_on: '2026-11-01 10:00:00',
                deleted_on: null,
                updated_at: '2026-11-01 10:00:00',
            },
        ],
        bookings: [
            {
                booking_id: 501,
                listing_id: 10,
                user_id: 99,
                check_in_date: '2026-12-10',
                check_out_date: '2026-12-12',
                number_of_guests: 2,
                cost_cents: 40000,
                canceled_on: null,
            },
        ],
    };

    const runBuilder = (table) => {
        const filters = [];
        const nulls = [];
        const builder = {
            join() {return builder;},
            leftJoin() {return builder;},
            select() {return builder;},
            orderBy() {return builder;},
            forUpdate() {return builder;},
            where(columnOrObj, value) {
                if (typeof columnOrObj === 'string') {
                    filters.push([columnOrObj.replace(/^.*\./, ''), value]);
                } else {
                    for (const [k, v] of Object.entries(columnOrObj)) {
                        filters.push([k.replace(/^.*\./, ''), v]);
                    }
                }
                return builder;
            },
            whereNull(column) {
                nulls.push(column.replace(/^.*\./, ''));
                return builder;
            },
            async update(values) {
                assert.ok(table === 'listing' || table === 'booking');
                const rows = table === 'listing' ? state.listings : state.bookings;
                let count = 0;
                for (const item of rows) {
                    const matchFilters = filters.every(([k, v]) => String(item[k]) === String(v));
                    const matchNulls = nulls.every((k) => item[k] == null);
                    if (matchFilters && matchNulls) {
                        Object.assign(item, values);
                        count += 1;
                    }
                }
                return count;
            },
            async first() {
                const rows = await builder;
                return rows[0];
            },
            then(resolve, reject) {
                if (table === 'listing') {
                    const matched = state.listings.filter((item) =>
                        filters.every(([k, v]) => String(item[k]) === String(v))
                        && nulls.every((k) => item[k] == null));
                    return Promise.resolve(matched).then(resolve, reject);
                }
                const matched = state.bookings
                    .filter((item) =>
                        filters.every(([k, v]) => String(item[k]) === String(v))
                        && nulls.every((k) => item[k] == null))
                    .map((booking) => {
                        const listing = state.listings.find((l) => String(l.listing_id) === String(booking.listing_id));
                        return {
                            ...booking,
                            listing_name: listing.name,
                            listing_city: listing.city,
                            listing_state: listing.state,
                            listing_visible: listing.approved_on != null && listing.deleted_on == null ? 1 : 0,
                        };
                    });
                return Promise.resolve(matched).then(resolve, reject);
            },
        };
        return builder;
    };

    const database = (table) => runBuilder(table);
    database.fn = {now: () => '2026-11-26T18:00:00.000Z'};
    database.raw = (sql) => sql;
    database.transaction = async (fn) => fn(database);
    return {database, state};
}

async function routerFixture(t, managementOverrides = {}) {
    const calls = [];
    const authenticate = (req, res, next) => {
        if (req.headers.authorization !== 'Bearer test-admin') {
            return res.status(403).json({success: false});
        }
        req.user = {userId: 1, role: 'admin'};
        return next();
    };
    const app = express();
    app.use(express.json());
    app.use('/admin', createAdminRouter({
        database: {},
        authenticate,
        management: {
            findAllListings: async () => {
                calls.push({op: 'findAllListings'});
                return [shapeManagedListing(row())];
            },
            removeListing: async (database, listingId) => {
                calls.push({op: 'removeListing', listingId});
                if (listingId === '1') return 'ok';
                if (listingId === '2') return 'already-removed';
                return 'not-found';
            },
            ...managementOverrides,
        },
    }));
    app.use(errorHandler);

    const server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    t.after(() => new Promise((resolve) => {server.closeAllConnections(); server.close(resolve);}));

    const base = `http://127.0.0.1:${server.address().port}/admin`;
    const request = (path, {token = 'test-admin', method = 'GET'} = {}) => fetch(`${base}${path}`, {
        method,
        headers: {Authorization: `Bearer ${token}`},
    });
    return {request, calls};
}

test('deriveListingStatus distinguishes removed, approved, and pending', () => {
    assert.equal(deriveListingStatus({approved_on: null, deleted_on: null}), 'pending');
    assert.equal(deriveListingStatus({approved_on: '2026-11-02', deleted_on: null}), 'approved');
    assert.equal(deriveListingStatus({approved_on: '2026-11-02', deleted_on: '2026-11-05'}), 'removed');
    assert.equal(deriveListingStatus({approved_on: null, deleted_on: '2026-11-05'}), 'removed');
});

test('findAllListings fetches across all hosts and statuses without filtering approved_on or deleted_on', async () => {
    const database = createFakeDatabase({
        listings: [
            row({listing_id: 1, approved_on: '2026-11-02T00:00:00Z', deleted_on: null}),
            row({listing_id: 2, host_id: 8, approved_on: null, deleted_on: null}),
            row({listing_id: 3, host_id: 9, approved_on: '2026-11-02T00:00:00Z', deleted_on: '2026-11-03T00:00:00Z'}),
        ],
        photos: [
            {listing_id: 1, photo_id: 11},
            {listing_id: 3, photo_id: 12},
        ],
    });
    const listings = await findAllListings(database);
    assert.equal(database.calls.some(({method}) => method === 'whereNull'), false);
    const selectCall = database.calls.find(({table, method}) => table === 'listing' && method === 'select');
    assert.ok(selectCall.args.includes('app_user.name as host_name'));
    assert.ok(selectCall.args.includes('app_user.email as host_email'));
    assert.deepEqual(listings.map((l) => [l.listing_id, l.status, l.host.name, l.photo_ids]), [
        ['1', 'approved', 'Dana Lee', ['11']],
        ['2', 'pending', 'Dana Lee', []],
        ['3', 'removed', 'Dana Lee', ['12']],
    ]);
});

test('removeListing atomically soft-deletes active listings and reports already-removed or not-found', async () => {
    const okDb = createFakeDatabase({updateCount: 1});
    assert.equal(await removeListing(okDb, '10'), 'ok');
    assert.ok(okDb.calls.some(({method, args}) => method === 'whereNull' && args[0] === 'deleted_on'));
    assert.ok(okDb.calls.some(({method, args}) => method === 'update' && args[0].deleted_on === 'NOW()' && args[0].updated_at === 'NOW()'));
    assert.ok(okDb.calls.some(({method, args}) => method === 'update' && args[0].deleted_by_role === 'admin'));

    const alreadyDb = createFakeDatabase({updateCount: 0, existing: {listing_id: 10}});
    assert.equal(await removeListing(alreadyDb, '10'), 'already-removed');

    const missingDb = createFakeDatabase({updateCount: 0, existing: undefined});
    assert.equal(await removeListing(missingDb, '999'), 'not-found');
});

test('removing a listing preserves active bookings so customers can still view and cancel them', async () => {
    const {database, state} = createInMemoryBookingDb();

    const outcome = await removeListing(database, '10');
    assert.equal(outcome, 'ok');
    assert.ok(state.listings[0].deleted_on !== null);
    assert.equal(state.bookings.length, 1);

    const bookings = await listBookings(database, 99, '2026-11-26');
    assert.equal(bookings.length, 1);
    assert.equal(bookings[0].id, '501');
    assert.equal(bookings[0].status, 'upcoming');
    assert.equal(bookings[0].canCancel, true);
    assert.equal(bookings[0].listing.name, 'Bayview Villa');
    assert.equal(bookings[0].listing.isListed, false);

    const canceled = await cancelBooking(database, 99, '501', '2026-11-26');
    assert.equal(canceled.outcome, 'canceled');
    assert.equal(canceled.booking.status, 'canceled');
});

test('GET /admin/listings and DELETE /admin/listings/:listingId enforce auth and return expected statuses', async (t) => {
    const {request, calls} = await routerFixture(t);

    assert.equal((await request('/listings', {token: 'customer'})).status, 403);
    assert.equal((await request('/listings/1', {method: 'DELETE', token: 'host'})).status, 403);

    const listRes = await request('/listings');
    assert.equal(listRes.status, 200);
    const listBody = await listRes.json();
    assert.equal(listBody.success, true);
    assert.equal(listBody.listings.length, 1);

    const delOk = await request('/listings/1', {method: 'DELETE'});
    assert.equal(delOk.status, 200);
    assert.deepEqual(await delOk.json(), {success: true, message: 'Listing removed.', listing_id: '1'});

    const delConflict = await request('/listings/2', {method: 'DELETE'});
    assert.equal(delConflict.status, 409);

    const delMissing = await request('/listings/99', {method: 'DELETE'});
    assert.equal(delMissing.status, 404);

    const delBadId = await request('/listings/abc', {method: 'DELETE'});
    assert.equal(delBadId.status, 404);

    const delOverflowId = await request('/listings/99999999999999999999', {method: 'DELETE'});
    assert.equal(delOverflowId.status, 404);

    const photoOverflowId = await request('/listings/99999999999999999999/photos/1');
    assert.equal(photoOverflowId.status, 404);

    assert.equal(calls.length, 4);
});
