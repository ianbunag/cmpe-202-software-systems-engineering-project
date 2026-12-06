import assert from 'node:assert/strict';
import createKnex from 'knex';
import {test} from 'node:test';
import {
    findListingPhoto, findPendingListings, parseListingId, reviewListing, shapePendingListing,
} from '../services/approvals.js';

// A minimal stand-in for a Knex instance: every builder method records its call and
// returns the builder, and awaiting the builder resolves to the canned rows for its table.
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

function row(overrides = {}) {
    return {
        listing_id: 1, host_id: 7, host_name: 'Dana Lee', host_email: 'dana@example.com',
        name: 'Cabin', description: 'A cabin.', amenities: null,
        street_address: '1 Main St', city: 'San Jose', state: 'CA', zip_code: '95112',
        phone_number: '+1 (408) 555-0100', email: null,
        check_in_time: '15:00:00', check_out_time: '11:00:00',
        operating_hours_start: null, operating_hours_end: null,
        cost_cents: 12500, max_guests: 4, created_at: new Date('2026-11-01T10:30:00Z'),
        ...overrides,
    };
}

test('accepts only positive whole-number ids', () => {
    assert.equal(parseListingId('17'), '17');
    for (const value of ['0', '-1', '1.5', 'abc', '', '007', undefined, 17, ['1'], '1'.repeat(21)]) {
        assert.equal(parseListingId(value), null);
    }
});

test('shapes a pending listing for the admin queue', () => {
    assert.deepEqual(shapePendingListing(row(), ['4', '9']), {
        listing_id: 1, name: 'Cabin', description: 'A cabin.', amenities: null,
        street_address: '1 Main St', city: 'San Jose', state: 'CA', zip_code: '95112',
        phone_number: '+1 (408) 555-0100', email: null,
        check_in_time: '15:00:00', check_out_time: '11:00:00',
        operating_hours_start: null, operating_hours_end: null,
        cost_cents: 12500, max_guests: 4, submitted_on: '2026-11-01T10:30:00.000Z',
        host: {host_id: 7, name: 'Dana Lee', email: 'dana@example.com'},
        photo_ids: ['4', '9'],
    });
});

test('shaping tolerates missing optional values and string numbers', () => {
    const shaped = shapePendingListing(row({amenities: undefined, created_at: null, cost_cents: '8900'}));
    assert.equal(shaped.amenities, null);
    assert.equal(shaped.submitted_on, null);
    assert.equal(shaped.cost_cents, 8900);
    assert.deepEqual(shaped.photo_ids, []);
});

test('the queue only asks for listings that are neither approved nor deleted', async () => {
    const database = createFakeDatabase({listings: [row()], photos: []});
    await findPendingListings(database);
    const guards = database.calls.filter(({method}) => method === 'whereNull').map(({args}) => args[0]);
    assert.deepEqual(guards.sort(), ['listing.approved_on', 'listing.deleted_on']);
});

test('the queue attaches photo ids to the right listing, in order', async () => {
    const database = createFakeDatabase({
        listings: [row({listing_id: 1}), row({listing_id: 2, name: 'Studio'})],
        photos: [{listing_id: 1, photo_id: 5}, {listing_id: 2, photo_id: 6}, {listing_id: 1, photo_id: 8}],
    });
    const queue = await findPendingListings(database);
    assert.deepEqual(queue.map((listing) => [listing.listing_id, listing.photo_ids]), [[1, ['5', '8']], [2, ['6']]]);
});

test('an empty queue skips the photo query', async () => {
    const database = createFakeDatabase({listings: []});
    assert.deepEqual(await findPendingListings(database), []);
    assert.equal(database.calls.some(({table}) => table === 'listing_photo'), false);
});

test('the actual Knex queue query selects host identity columns alongside listing columns', async (t) => {
    const database = createKnex({client: 'mysql2'});
    const statements = [];
    t.after(() => database.destroy());
    // Compile the real builder without acquiring a connection. A first array
    // argument to select() silently discarded the following host aliases.
    t.mock.method(database.client, 'runner', (builder) => ({run: async () => {
        statements.push(builder.toSQL().sql);
        return [];
    }}));
    await findPendingListings(database);
    assert.equal(statements.length, 1);
    assert.match(statements[0], /`app_user`\.`name` as `host_name`/);
    assert.match(statements[0], /`app_user`\.`email` as `host_email`/);
    assert.match(statements[0], /`listing`\.`name`/);
});

test('approving stamps approved_on, and only on a pending listing', async () => {
    const database = createFakeDatabase({updateCount: 1});
    assert.equal(await reviewListing(database, '3', 'approve'), 'ok');
    assert.deepEqual(database.calls.find(({method}) => method === 'update').args, [{approved_on: 'NOW()'}]);
    const guards = database.calls.filter(({method}) => method === 'whereNull').map(({args}) => args[0]);
    assert.deepEqual(guards.sort(), ['approved_on', 'deleted_on']);
});

test('rejecting soft-deletes the listing', async () => {
    const database = createFakeDatabase({updateCount: 1});
    assert.equal(await reviewListing(database, '3', 'reject'), 'ok');
    assert.deepEqual(database.calls.find(({method}) => method === 'update').args, [{deleted_on: 'NOW()', deleted_by_role: 'admin'}]);
});

test('a listing that was already reviewed is reported, not changed again', async () => {
    const database = createFakeDatabase({updateCount: 0, existing: {listing_id: 3}});
    assert.equal(await reviewListing(database, '3', 'approve'), 'already-reviewed');
});

test('a missing listing is reported as not found', async () => {
    const database = createFakeDatabase({updateCount: 0, existing: undefined});
    assert.equal(await reviewListing(database, '999', 'reject'), 'not-found');
});

test('unknown decisions are rejected before touching the database', async () => {
    const database = createFakeDatabase();
    await assert.rejects(reviewListing(database, '3', 'publish'), RangeError);
    assert.equal(database.calls.length, 0);
});

test('photo lookup matches both ids and selects only what it serves', async () => {
    const database = createFakeDatabase({existing: {mime_type: 'image/png', photo_data: Buffer.from('x')}});
    const photo = await findListingPhoto(database, '3', '8');
    assert.equal(photo.mime_type, 'image/png');
    assert.deepEqual(database.calls.find(({method}) => method === 'where').args, [{photo_id: '8', listing_id: '3'}]);
});
