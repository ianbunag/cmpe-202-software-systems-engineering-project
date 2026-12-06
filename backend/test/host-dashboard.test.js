import assert from 'node:assert/strict';
import {once} from 'node:events';
import {test} from 'node:test';
import express from 'express';
import {createHostRouter} from '../routes/host.js';
import {getHostAnalytics, getHostBookings, listOwnedListings} from '../services/host-dashboard.js';
import {buildHostAnalytics, currentOrUpcoming, parseHostAnalyticsQuery} from '../utils/host-analytics.js';
import {up, down} from '../migrations/20261205232459_add_listing_removal_source.js';

const TODAY = '2026-12-05';
const OPTIONS = {today: TODAY, days: 30, zipCode: null};
const makeListing = (id, overrides = {}) => ({
    listing_id: String(id), host_id: '42', name: `Property ${id}`, zip_code: '95112',
    approved_on: '2026-01-01', deleted_on: null, updated_at: '2026-12-01T00:00:00Z',
    cost_cents: '9007199254740991', max_guests: 4, ...overrides,
});
const makeBooking = (id, listingId, start, end, overrides = {}) => ({
    booking_id: String(id), listing_id: String(listingId), check_in_date: start, check_out_date: end,
    canceled_on: null, number_of_guests: 2, cost_cents: '30000',
    customer_name: 'Guest Example', customer_email: 'guest@example.test',
    firebase_uid: 'must-not-leak', user_id: '91', ...overrides,
});

test('host filters reject foreign owner filters, repeated values, and invalid periods/ZIP codes', () => {
    assert.deepEqual(parseHostAnalyticsQuery({}).value, {days: 30, zipCode: null});
    for (const days of ['30', '60', '90']) assert.equal(parseHostAnalyticsQuery({days, zip_code: '01234'}).value.days, Number(days));
    for (const query of [{host_id: '99'}, {days: '31'}, {days: ['30', '60']}, {zip_code: ['95112']}, {zip_code: '95112-1234'}, {zip_code: 'abc'}]) {
        assert.ok(parseHostAnalyticsQuery(query).error);
    }
});

test('stay classification includes arrivals today, excludes departures today and the far window boundary', () => {
    assert.equal(currentOrUpcoming(makeBooking(1, 1, TODAY, '2026-12-06'), TODAY, 30), 'current');
    assert.equal(currentOrUpcoming(makeBooking(1, 1, '2026-12-01', TODAY), TODAY, 30), null);
    assert.equal(currentOrUpcoming(makeBooking(1, 1, '2027-01-03', '2027-01-05'), TODAY, 30), 'upcoming');
    assert.equal(currentOrUpcoming(makeBooking(1, 1, '2027-01-04', '2027-01-05'), TODAY, 30), null);
    assert.equal(currentOrUpcoming(makeBooking(1, 1, TODAY, '2026-12-06', {canceled_on: TODAY}), TODAY, 30), null);
});

test('ZIP totals clip nights, retain removed-property reservations, and ignore unrelated booking rows', () => {
    const listings = [makeListing(1), makeListing(2, {zip_code: '95112-1234', deleted_on: TODAY, deleted_by_role: 'admin'}), makeListing(3, {zip_code: '01234', approved_on: null})];
    const bookings = [
        makeBooking(1, 1, '2026-12-03', '2026-12-07'), // 2 occupied, 2 reserved, current
        makeBooking(2, 2, '2026-12-10', '2026-12-12'), // 2 reserved despite removed listing
        makeBooking(3, 2, '2026-12-11', '2026-12-13', {canceled_on: TODAY}),
        makeBooking(4, 99, TODAY, '2026-12-30'), // not one of these host's listings
    ];
    const result = buildHostAnalytics({...OPTIONS, listings, bookings});
    assert.deepEqual(result.listing_counts, {total: 3, approved: 1, pending: 1, removed: 1});
    assert.deepEqual(result.nights, {occupied: 2, reserved: 4});
    assert.deepEqual(result.booking_counts, {current: 1, upcoming: 1});
    assert.deepEqual(result.zip_codes.map((zip) => zip.zip_code), ['01234', '95112']);
    assert.equal(result.zip_codes[1].listing_counts.total, 2);
    const filtered = buildHostAnalytics({...OPTIONS, listings, bookings, zipCode: '01234'});
    assert.equal(filtered.listing_counts.total, 1);
    assert.deepEqual(filtered.nights, {occupied: 0, reserved: 0});
});

test('30/60/90-day windows cross year boundaries and include long stays and occupied history before cancellation', () => {
    for (const days of [30, 60, 90]) {
        const result = buildHostAnalytics({today: TODAY, days, listings: [makeListing(1)], bookings: [makeBooking(1, 1, '2026-01-01', '2027-12-31')]});
        assert.deepEqual(result.nights, {occupied: days, reserved: days});
        assert.equal(result.booking_counts.current, 1);
    }
    const canceled = buildHostAnalytics({...OPTIONS, listings: [makeListing(1)], bookings: [makeBooking(1, 1, '2026-12-01', '2026-12-10', {canceled_on: '2026-12-03'})]});
    assert.deepEqual(canceled.nights, {occupied: 2, reserved: 0});
    assert.deepEqual(canceled.booking_counts, {current: 0, upcoming: 0});
    assert.deepEqual(buildHostAnalytics({...OPTIONS, listings: [], bookings: []}).zip_codes, []);
});

// Relational fixture evaluates the service's actual ownership/date/ZIP predicates.
// It includes another host and private columns to detect missing filters/DTO leaks.
function memoryDatabase() {
    const listings = [makeListing(1), makeListing(2, {deleted_on: TODAY, deleted_by_role: 'admin'}), makeListing(3, {host_id: '99'}), makeListing(4, {zip_code: '01234', approved_on: null})];
    const bookings = [makeBooking(1, 1, '2026-12-03', '2026-12-07'), makeBooking(2, 2, '2026-12-10', '2026-12-12'), makeBooking(3, 3, '2026-12-10', '2026-12-12'), makeBooking(4, 1, '2026-12-10', '2026-12-12', {canceled_on: TODAY})];
    const calls = [];
    const database = (table) => {
        let rows = table === 'listing' ? listings : bookings.map((booking) => {
            const listing = listings.find((value) => value.listing_id === booking.listing_id);
            return {...listing, ...booking, listing_name: listing.name};
        });
        const read = (row, field) => row[field.split('.').at(-1)];
        const builder = {
            join() {return this;}, select() {return this;}, orderBy() {return this;},
            where(field, op, value) {
                calls.push({table, field, op, value});
                if (value === undefined) {value = op; op = '=';}
                rows = rows.filter((row) => op === '=' ? String(read(row, field)) === String(value) : op === '>' ? read(row, field) > value : read(row, field) <= value);
                return this;
            },
            whereNull(field) {rows = rows.filter((row) => read(row, field) == null); return this;},
            whereRaw(sql, [zip]) {assert.match(sql, /LEFT\(listing.zip_code, 5\)/); rows = rows.filter((row) => row.zip_code.slice(0, 5) === zip); return this;},
            then(resolve, reject) {return Promise.resolve(rows).then(resolve, reject);},
        };
        return builder;
    };
    database.raw = (sql) => sql;
    return {database, calls};
}

test('owned-directory and analytics services scope every query to the host, including removed rows', async () => {
    const {database, calls} = memoryDatabase();
    const listings = await listOwnedListings(database, '42');
    assert.deepEqual(listings.map((listing) => listing.id), ['1', '2', '4']);
    assert.equal(listings[1].deleted_by_role, 'admin');
    assert.equal(listings[0].cost_cents, '9007199254740991');
    assert.equal(listings[0].host_id, undefined);
    const result = await getHostAnalytics(database, '42', OPTIONS);
    assert.deepEqual(result.nights, {occupied: 2, reserved: 4});
    assert.equal(calls.filter((call) => call.field === 'listing.host_id' && call.op === '42').length, 3);
    const empty = await getHostAnalytics(database, '42', {...OPTIONS, zipCode: '99999'});
    assert.equal(empty.listing_counts.total, 0);
});

test('host booking service includes removed-property guests, excludes other hosts/cancellations, and whitelists PII', async () => {
    const {database} = memoryDatabase();
    const bookings = await getHostBookings(database, '42', OPTIONS);
    assert.deepEqual(bookings.map((booking) => booking.id), ['1', '2']);
    assert.deepEqual(bookings[1].customer, {name: 'Guest Example', email: 'guest@example.test'});
    assert.equal(bookings[1].listing_status, 'removed');
    assert.equal(bookings[1].deleted_by_role, 'admin');
    assert.ok(!JSON.stringify(bookings).includes('must-not-leak'));
    assert.equal(bookings[0].user_id, undefined);
    assert.deepEqual(await getHostBookings(database, '42', {...OPTIONS, zipCode: '01234'}), []);
});

async function fixture(t, {fail = false, realAuth = false} = {}) {
    const calls = [];
    const {database} = memoryDatabase();
    const authenticate = (req, res, next) => {
        if (req.headers['x-role'] !== 'host') return res.status(403).json({success: false});
        req.user = {userId: '42'}; next();
    };
    const wrap = (read) => async (...args) => {
        calls.push(args.slice(1));
        if (fail) throw new Error('private SQL credentials');
        return read(...args);
    };
    const app = express();
    app.use('/host', createHostRouter({database, authenticate: realAuth ? undefined : authenticate, today: () => TODAY,
        dashboard: {listOwnedListings: wrap(listOwnedListings), getHostAnalytics: wrap(getHostAnalytics), getHostBookings: wrap(getHostBookings)}}));
    app.use((error, req, res, next) => { // eslint-disable-line no-unused-vars
        res.status(error.status || 500).json({success: false, message: error.message});
    });
    const server = app.listen(0, '127.0.0.1'); await once(server, 'listening');
    t.after(() => new Promise((resolve) => {server.closeAllConnections(); server.close(resolve);}));
    const request = (path, role = 'host') => fetch(`http://127.0.0.1:${server.address().port}/host${path}`, {headers: {'x-role': role}});
    return {request, calls};
}

test('host read endpoints return private owner-scoped data and actual customer details', async (t) => {
    const {request, calls} = await fixture(t);
    for (const path of ['/listings', '/analytics?days=60', '/bookings?zip_code=95112']) {
        const response = await request(path);
        assert.equal(response.status, 200);
        assert.equal(response.headers.get('cache-control'), 'private, no-store');
        const body = await response.json();
        if (path.startsWith('/bookings')) assert.equal(body.bookings[1].deleted_by_role, 'admin');
        if (path.startsWith('/analytics')) assert.equal(body.analytics.period_days, 60);
    }
    assert.ok(calls.every(([id]) => id === '42'));
});

test('host endpoints reject non-hosts and forged/invalid filters before accessing data', async (t) => {
    const {request, calls} = await fixture(t);
    for (const path of ['/listings', '/analytics', '/bookings']) {
        for (const role of ['customer', 'admin', '']) assert.equal((await request(path, role)).status, 403);
    }
    for (const path of ['/listings?host_id=99', '/analytics?host_id=99', '/analytics?days=30&days=60', '/bookings?days=0', '/bookings?zip_code=abc']) {
        assert.equal((await request(path)).status, 400);
    }
    assert.equal(calls.length, 0);
});

test('real middleware rejects missing authentication; failures hide SQL details', async (t) => {
    const {request: unauthenticated} = await fixture(t, {realAuth: true});
    for (const path of ['/listings', '/analytics', '/bookings']) assert.equal((await unauthenticated(path)).status, 401);
    const {request} = await fixture(t, {fail: true});
    for (const path of ['/listings', '/analytics', '/bookings']) {
        const response = await request(path);
        assert.equal(response.status, 500);
        assert.ok(!(await response.text()).includes('private SQL'));
    }
});

test('removal-source migration is additive and never guesses historical actors (SQL recorded only)', async () => {
    const queries = [];
    const database = {raw: async (sql) => queries.push(sql)};
    await up(database); await down(database);
    assert.match(queries[0], /ADD COLUMN deleted_by_role ENUM\('host', 'admin'\) NULL/);
    assert.match(queries[1], /DROP COLUMN deleted_by_role/);
    assert.ok(queries.every((query) => !/UPDATE listing/i.test(query)));
});
