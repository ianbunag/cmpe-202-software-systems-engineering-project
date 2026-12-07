import assert from 'node:assert/strict';
import {readdirSync, readFileSync} from 'node:fs';
import {test} from 'node:test';
import * as seedUsers from '../migrations/20261206021545_seed_demo_users.js';
import * as seedListings from '../migrations/20261206021546_seed_demo_listings.js';
import * as seedPhotos from '../migrations/20261206021547_seed_demo_listing_photos.js';
import * as seedAvailability from '../migrations/20261206021548_seed_demo_listing_availability.js';
import * as seedBookings from '../migrations/20261206021549_seed_demo_bookings.js';
import * as seedReviews from '../migrations/20261206021550_seed_demo_reviews.js';
import * as seedUnreviewedBookings from '../migrations/20261207010727_seed_demo_unreviewed_bookings.js';
import {bookingStatus, toBooking} from '../services/bookings.js';
import {datesOfStay, resolveStayAvailability} from '../services/rentals.js';
import {buildAnalytics, dayNumber} from '../utils/admin-analytics.js';
import {DEMO_LISTINGS, DEMO_USERS} from '../utils/demo-seed-data.js';
import {dateFromToday} from '../utils/demo-seed-helpers.js';
import {buildHostAnalytics} from '../utils/host-analytics.js';
import {validateAvailability} from '../utils/listing-availability.js';
import {validateReviewRequest} from '../utils/review-input.js';

const MIGRATIONS = [
    seedUsers,
    seedListings,
    seedPhotos,
    seedAvailability,
    seedBookings,
    seedReviews,
];

function createInMemoryKnex() {
    const tables = {
        app_user: [
            {user_id: 1, firebase_uid: 'placeholder_admin_johnian_bunag', name: 'John Ian Buñag', email: 'johnian.bunag@sjsu.edu', user_type: 'admin'},
            {user_id: 2, firebase_uid: 'placeholder_admin_bayjbnb', name: 'Admin User', email: 'admin.bayjbnb@ianbunag.dev', user_type: 'admin'},
            {user_id: 3, firebase_uid: 'placeholder_host_bayjbnb', name: 'Host User', email: 'host.bayjbnb@ianbunag.dev', user_type: 'host'},
            {user_id: 4, firebase_uid: 'placeholder_customer_bayjbnb', name: 'Customer User', email: 'customer.bayjbnb@ianbunag.dev', user_type: 'customer'},
        ],
        listing: [
            {
                listing_id: 1, host_id: 3, name: 'Downtown San Jose Loft',
                street_address: '50 W San Fernando St', city: 'San Jose', state: 'CA', zip_code: '95113',
                cost_cents: 8900, max_guests: 2, approved_on: '2026-11-01 12:00:00', deleted_on: null, deleted_by_role: null,
                email: 'loft@example.com',
            },
        ],
        listing_photo: [{photo_id: 1, listing_id: 1, original_filename: 'existing.png', mime_type: 'image/png', photo_data: Buffer.from('89504e470d0a1a0a', 'hex'), display_order: 1}],
        listing_availability: [{availability_id: 1, listing_id: 1, schedule_type: 'weekly', day_of_week: 1, availability_date: null, start_time: '00:00:00', end_time: '23:59:59', is_available: true}],
        booking: [{booking_id: 1, listing_id: 1, user_id: 4, check_in_date: dateFromToday(7), check_out_date: dateFromToday(10), number_of_guests: 2, cost_cents: 26700, canceled_on: null}],
        review: [],
    };
    const nextId = {app_user: 5, listing: 2, listing_photo: 2, listing_availability: 2, booking: 2, review: 1};

    const pkColumn = {
        app_user: 'user_id',
        listing: 'listing_id',
        listing_photo: 'photo_id',
        listing_availability: 'availability_id',
        booking: 'booking_id',
        review: 'review_id',
    };

    function getField(row, column) {
        if (column.includes('.')) {
            const [, col] = column.split('.');
            return row[col];
        }
        return row[column];
    }

    function queryBuilder(tableName) {
        let joins = [];
        const filters = [];
        let selectedColumns = null;
        let orderSpecs = [];

        function materializeRows() {
            let rows = tables[tableName].map((row) => ({...row}));
            for (const join of joins) {
                const [leftTbl, leftCol] = join.left.split('.');
                const [rightTbl, rightCol] = join.right.split('.');
                const matched = [];
                for (const row of rows) {
                    const baseVal = leftTbl === tableName ? row[leftCol] : rightTbl === tableName ? row[rightCol] : row.__joined?.[leftTbl]?.[leftCol] ?? row.__joined?.[rightTbl]?.[rightCol];
                    const targetCol = leftTbl === join.target ? leftCol : rightCol;
                    for (const foreignRow of tables[join.target]) {
                        if (baseVal !== undefined && String(baseVal) === String(foreignRow[targetCol])) {
                            matched.push({
                                ...row,
                                __joined: {...(row.__joined ?? {}), [join.target]: foreignRow},
                            });
                        }
                    }
                }
                rows = matched;
            }
            return rows.filter((row) => filters.every((fn) => fn(row)));
        }

        function projectRow(row) {
            if (!selectedColumns) {
                const clean = {...row};
                delete clean.__joined;
                return clean;
            }
            const projected = {};
            for (const spec of selectedColumns) {
                if (typeof spec === 'string') {
                    const [colExpr, alias] = spec.split(/\s+as\s+/i);
                    const [tbl, col] = colExpr.includes('.') ? colExpr.split('.') : [tableName, colExpr];
                    const value = tbl === tableName ? row[col] : row.__joined?.[tbl]?.[col];
                    projected[alias || col] = value;
                } else if (spec?.__rawDateFormat) {
                    const [tbl, col] = spec.column.includes('.') ? spec.column.split('.') : [tableName, spec.column];
                    const value = tbl === tableName ? row[col] : row.__joined?.[tbl]?.[col];
                    projected[spec.alias] = value ? String(value).slice(0, 10) : null;
                }
            }
            return projected;
        }

        function executeSelect() {
            let rows = materializeRows();
            if (orderSpecs.length) {
                rows = [...rows].sort((a, b) => {
                    for (const col of orderSpecs) {
                        const va = String(getField(a, col) ?? '');
                        const vb = String(getField(b, col) ?? '');
                        if (va !== vb) return va.localeCompare(vb);
                    }
                    return 0;
                });
            }
            return rows.map(projectRow);
        }

        const builder = {
            join(target, left, right) {
                joins.push({target, left, right});
                return builder;
            },
            where(colOrFn, opOrVal, maybeVal) {
                if (colOrFn && typeof colOrFn === 'object') {
                    for (const [k, v] of Object.entries(colOrFn)) {
                        builder.where(k, v);
                    }
                    return builder;
                }
                if (typeof colOrFn === 'string') {
                    const op = maybeVal === undefined ? '=' : opOrVal;
                    const expected = maybeVal === undefined ? opOrVal : maybeVal;
                    const [tbl, col] = colOrFn.includes('.') ? colOrFn.split('.') : [tableName, colOrFn];
                    filters.push((row) => {
                        const actual = tbl === tableName ? row[col] : row.__joined?.[tbl]?.[col];
                        if (op === '<=') return String(actual) <= String(expected);
                        return String(actual) === String(expected);
                    });
                }
                return builder;
            },
            whereIn(colExpr, values) {
                const set = new Set(values.map(String));
                const [tbl, col] = colExpr.includes('.') ? colExpr.split('.') : [tableName, colExpr];
                filters.push((row) => {
                    const actual = tbl === tableName ? row[col] : row.__joined?.[tbl]?.[col];
                    return set.has(String(actual));
                });
                return builder;
            },
            whereNull(colExpr) {
                const [tbl, col] = colExpr.includes('.') ? colExpr.split('.') : [tableName, colExpr];
                filters.push((row) => {
                    const actual = tbl === tableName ? row[col] : row.__joined?.[tbl]?.[col];
                    return actual === null || actual === undefined;
                });
                return builder;
            },
            whereNotNull(colExpr) {
                const [tbl, col] = colExpr.includes('.') ? colExpr.split('.') : [tableName, colExpr];
                filters.push((row) => {
                    const actual = tbl === tableName ? row[col] : row.__joined?.[tbl]?.[col];
                    return actual !== null && actual !== undefined;
                });
                return builder;
            },
            select(...cols) {
                selectedColumns = cols.flat();
                return builder;
            },
            orderBy(cols) {
                orderSpecs = Array.isArray(cols) ? cols : [cols];
                return builder;
            },
            insert(payload) {
                const items = Array.isArray(payload) ? payload : [payload];
                const insertedIds = [];
                const upsert = {
                    onConflict(conflictCol) {
                        return {
                            merge(mergeCols) {
                                for (const item of items) {
                                    const existing = tables[tableName].find((r) => r[conflictCol] === item[conflictCol]);
                                    if (existing) {
                                        for (const c of mergeCols) existing[c] = item[c];
                                    } else {
                                        const id = nextId[tableName]++;
                                        tables[tableName].push({[pkColumn[tableName]]: id, ...item});
                                        insertedIds.push(id);
                                    }
                                }
                                return Promise.resolve(insertedIds);
                            },
                        };
                    },
                    then(resolve, reject) {
                        try {
                            for (const item of items) {
                                enforceForeignKeysAndUniques(tableName, item, tables);
                                const id = nextId[tableName]++;
                                tables[tableName].push({[pkColumn[tableName]]: id, ...item});
                                insertedIds.push(id);
                            }
                            Promise.resolve(insertedIds).then(resolve, reject);
                        } catch (error) {
                            Promise.reject(error).then(resolve, reject);
                        }
                    },
                };
                return upsert;
            },
            del() {
                const toRemove = new Set(materializeRows().map((row) => row[pkColumn[tableName]]));
                if (tableName === 'app_user') {
                    for (const l of tables.listing) {
                        if (toRemove.has(l.host_id)) throw new Error('FK_RESTRICT: listing references app_user');
                    }
                    for (const b of tables.booking) {
                        if (toRemove.has(b.user_id)) throw new Error('FK_RESTRICT: booking references app_user');
                    }
                }
                if (tableName === 'listing') {
                    for (const b of tables.booking) {
                        if (toRemove.has(b.listing_id)) throw new Error('FK_RESTRICT: booking references listing');
                    }
                    for (const r of tables.review) {
                        if (toRemove.has(r.listing_id)) throw new Error('FK_RESTRICT: review references listing');
                    }
                    tables.listing_photo = tables.listing_photo.filter((p) => !toRemove.has(p.listing_id));
                    tables.listing_availability = tables.listing_availability.filter((a) => !toRemove.has(a.listing_id));
                }
                if (tableName === 'booking') {
                    for (const r of tables.review) {
                        if (toRemove.has(r.booking_id)) throw new Error('FK_RESTRICT: review references booking');
                    }
                }
                const before = tables[tableName].length;
                tables[tableName] = tables[tableName].filter((row) => !toRemove.has(row[pkColumn[tableName]]));
                return Promise.resolve(before - tables[tableName].length);
            },
            then(resolve, reject) {
                Promise.resolve(executeSelect()).then(resolve, reject);
            },
        };
        return builder;
    }

    function knexFn(tableName) {
        return queryBuilder(tableName);
    }

    knexFn.raw = (sql) => {
        const match = /DATE_FORMAT\(([^,]+),\s*'%Y-%m-%d'\)\s+AS\s+(\w+)/i.exec(sql);
        if (!match) throw new Error(`Unsupported raw SQL in mock: ${sql}`);
        return {__rawDateFormat: true, column: match[1].trim(), alias: match[2].trim()};
    };
    knexFn.transaction = async (cb) => cb(knexFn);
    knexFn.tables = tables;
    return knexFn;
}

function enforceForeignKeysAndUniques(tableName, item, tables) {
    if (tableName === 'app_user') {
        if (tables.app_user.some((u) => u.email === item.email || u.firebase_uid === item.firebase_uid)) {
            throw new Error(`DUPLICATE_USER: ${item.email}`);
        }
    }
    if (tableName === 'listing') {
        if (!tables.app_user.some((u) => u.user_id === item.host_id)) throw new Error('FK_LISTING_HOST');
    }
    if (tableName === 'listing_photo') {
        if (!tables.listing.some((l) => l.listing_id === item.listing_id)) throw new Error('FK_PHOTO_LISTING');
    }
    if (tableName === 'listing_availability') {
        if (!tables.listing.some((l) => l.listing_id === item.listing_id)) throw new Error('FK_AVAILABILITY_LISTING');
    }
    if (tableName === 'booking') {
        if (!tables.listing.some((l) => l.listing_id === item.listing_id)) throw new Error('FK_BOOKING_LISTING');
        if (!tables.app_user.some((u) => u.user_id === item.user_id)) throw new Error('FK_BOOKING_USER');
    }
    if (tableName === 'review') {
        if (tables.review.some((r) => r.booking_id === item.booking_id)) throw new Error('UQ_REVIEW_BOOKING');
        if (!tables.booking.some((b) => b.booking_id === item.booking_id)) throw new Error('FK_REVIEW_BOOKING');
        if (!tables.listing.some((l) => l.listing_id === item.listing_id)) throw new Error('FK_REVIEW_LISTING');
        if (!tables.app_user.some((u) => u.user_id === item.user_id)) throw new Error('FK_REVIEW_USER');
    }
}

test('all 6 demo migrations seed valid, comprehensive data and roll back cleanly', async () => {
    assert.ok(DEMO_USERS instanceof Map);
    assert.ok(DEMO_LISTINGS instanceof Map);
    const knex = createInMemoryKnex();
    for (const migration of MIGRATIONS) {
        await migration.up(knex);
    }

    const {app_user: users, listing: listings, listing_photo: photos, listing_availability: availability, booking: bookings, review: reviews} = knex.tables;
    const newUsers = users.filter((u) => u.user_id >= 5);
    const newListings = listings.filter((l) => l.listing_id >= 2);
    const newPhotos = photos.filter((p) => p.photo_id >= 2);
    const newAvailability = availability.filter((a) => a.availability_id >= 2);
    const newBookings = bookings.filter((b) => b.booking_id >= 2);

    // 1. Emails & user enums
    assert.equal(newUsers.length, 9);
    assert.deepEqual([...new Set(newUsers.map((u) => u.user_type))].sort(), ['admin', 'customer', 'host']);
    for (const user of newUsers) {
        assert.match(user.email, /@ianbunag\.dev$/);
    }
    for (const listing of newListings) {
        if (listing.email !== null) assert.match(listing.email, /@ianbunag\.dev$/);
    }

    // 2. All 25 addresses from address.csv & deleted_by_role enum values
    const csvLines = readFileSync(new URL('../migrations/assets/address.csv', import.meta.url), 'utf8')
        .trim().split(/\r?\n/).slice(1);
    const csvAddresses = new Set(csvLines.map((line) => line.split(',')[0]));
    assert.equal(newListings.length, 25);
    assert.deepEqual(new Set(newListings.map((l) => l.street_address)), csvAddresses);
    assert.deepEqual([...new Set(newListings.map((l) => l.deleted_by_role ?? 'null'))].sort(), ['admin', 'host', 'null']);
    assert.ok(newListings.some((l) => l.approved_on === null && l.deleted_on === null));
    assert.ok(newListings.some((l) => l.approved_on !== null && l.deleted_on === null));

    // 3. All 24 exteriors & 30 interiors used + valid magic bytes + 1 empty-photo active listing
    const expectedExteriors = readdirSync(new URL('../migrations/assets/house-exteriors', import.meta.url)).map((f) => `ext:${f}`);
    const expectedInteriors = readdirSync(new URL('../migrations/assets/house-interiors', import.meta.url)).map((f) => `int:${f}`);
    const usedFiles = new Set(newPhotos.map((p) => p.original_filename));
    for (const file of [...expectedExteriors, ...expectedInteriors]) {
        const basename = file.slice(4);
        assert.ok(usedFiles.has(basename), `Expected asset ${basename} to be seeded`);
    }
    for (const photo of newPhotos) {
        const isJpeg = photo.photo_data.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex'));
        const isWebp = photo.photo_data.toString('ascii', 0, 4) === 'RIFF' && photo.photo_data.toString('ascii', 8, 12) === 'WEBP';
        assert.ok(photo.mime_type === 'image/jpeg' ? isJpeg : photo.mime_type === 'image/webp' && isWebp);
    }
    assert.ok(newListings.some((l) => l.approved_on && !l.deleted_on && !newPhotos.some((p) => p.listing_id === l.listing_id)));

    // 4. Availability enums & validator checks
    assert.deepEqual([...new Set(newAvailability.map((a) => a.schedule_type))].sort(), ['date_override', 'weekly']);
    assert.deepEqual([...new Set(newAvailability.map((a) => Boolean(a.is_available)))].sort(), [false, true]);
    for (const listing of newListings) {
        const rows = newAvailability
            .filter((a) => a.listing_id === listing.listing_id)
            .map(({schedule_type, day_of_week, availability_date, start_time, end_time, is_available}) => ({
                schedule_type, day_of_week, availability_date, start_time, end_time, is_available: Boolean(is_available),
            }));
        const {errors} = validateAvailability(rows);
        assert.deepEqual(errors, {}, `Availability invalid for ${listing.name}`);
    }

    // 5. Bookings: statuses, non-overlap, schedule compatibility, cost & guests
    const today = dateFromToday(0);
    const statuses = new Set();
    const activeByListing = new Map();
    for (const booking of newBookings) {
        const listing = newListings.find((l) => l.listing_id === booking.listing_id);
        const nights = dayNumber(booking.check_out_date) - dayNumber(booking.check_in_date);
        assert.ok(nights >= 1 && nights <= 14);
        assert.ok(booking.number_of_guests >= 1 && booking.number_of_guests <= listing.max_guests);
        assert.equal(booking.cost_cents, listing.cost_cents * nights);

        statuses.add(bookingStatus({
            checkInDate: booking.check_in_date,
            checkOutDate: booking.check_out_date,
            canceledOn: booking.canceled_on,
        }, today));

        if (!booking.canceled_on) {
            const key = String(booking.listing_id);
            const ranges = activeByListing.get(key) ?? [];
            assert.equal(ranges.some((r) => booking.check_in_date < r.out && booking.check_out_date > r.in), false);
            ranges.push({in: booking.check_in_date, out: booking.check_out_date});
            activeByListing.set(key, ranges);

            const schedule = newAvailability.filter((a) => a.listing_id === booking.listing_id);
            const stayDates = datesOfStay(booking.check_in_date, nights);
            assert.equal(resolveStayAvailability(listing, schedule, stayDates, null).scheduleOpen, true);
        }
    }
    assert.deepEqual([...statuses].sort(), ['canceled', 'in_progress', 'past', 'upcoming']);

    // 6. 30 / 60 / 90-day analytics growth
    const analyticsByDays = [30, 60, 90].map((days) => buildAnalytics({
        today, days,
        listings: newListings.map((l) => ({...l, host_name: 'Host'})),
        bookings: newBookings.map((b) => ({
            ...b,
            canceled_on: b.canceled_on ? b.canceled_on.slice(0, 10) : null,
        })),
        hosts: [],
    }));
    assert.ok(analyticsByDays[0].nights.occupied < analyticsByDays[1].nights.occupied);
    assert.ok(analyticsByDays[1].nights.occupied < analyticsByDays[2].nights.occupied);
    assert.ok(analyticsByDays[0].nights.reserved < analyticsByDays[1].nights.reserved);
    assert.ok(analyticsByDays[1].nights.reserved < analyticsByDays[2].nights.reserved);
    assert.ok(analyticsByDays[2].listings.some((l) => l.stay_cancellations > 0));

    const hostAnalytics90 = buildHostAnalytics({
        today, days: 90,
        listings: newListings.filter((l) => l.host_id === 3),
        bookings: newBookings.map((b) => ({...b, canceled_on: b.canceled_on ? b.canceled_on.slice(0, 10) : null})),
    });
    assert.ok(hostAnalytics90.nights.occupied > 0 && hostAnalytics90.nights.reserved > 0);

    // 7. Reviews: all 1..5 stars, valid past eligible bookings, plus >=1 unreviewed customer.bayjbnb stay
    assert.deepEqual([...new Set(reviews.map((r) => r.rating))].sort(), [1, 2, 3, 4, 5]);
    for (const review of reviews) {
        const booking = newBookings.find((b) => b.booking_id === review.booking_id);
        const listing = newListings.find((l) => l.listing_id === review.listing_id);
        assert.ok(booking && listing);
        assert.equal(booking.listing_id, review.listing_id);
        assert.equal(booking.user_id, review.user_id);
        assert.equal(booking.canceled_on, null);
        assert.ok(booking.check_out_date < today);
        assert.ok(listing.approved_on && !listing.deleted_on);
        const {errors} = validateReviewRequest({rating: review.rating, comment: review.comment});
        assert.deepEqual(errors, {});
    }
    const demoCustomerCanReview = newBookings
        .filter((b) => b.user_id === 4 && !b.canceled_on && b.check_out_date < today)
        .some((b) => {
            const l = newListings.find((x) => x.listing_id === b.listing_id);
            const hasReview = reviews.some((r) => r.booking_id === b.booking_id);
            return toBooking({
                ...b, listing_name: l.name, listing_city: l.city, listing_state: l.state,
                listing_visible: Boolean(l.approved_on && !l.deleted_on),
                review_rating: hasReview ? 5 : null,
                review_comment: hasReview ? 'Great stay' : null,
                review_created_at: hasReview ? '2026-12-01 12:00:00' : null,
            }, today).canReview;
        });
    assert.equal(demoCustomerCanReview, true);

    // 8. Reverse-order rollback preserves all pre-existing data cleanly
    for (const migration of [...MIGRATIONS].reverse()) {
        await migration.down(knex);
    }
    assert.equal(knex.tables.app_user.length, 4);
    assert.equal(knex.tables.listing.length, 1);
    assert.equal(knex.tables.listing_photo.length, 1);
    assert.equal(knex.tables.listing_availability.length, 1);
    assert.equal(knex.tables.booking.length, 1);
    assert.equal(knex.tables.review.length, 0);
});

test('unreviewed past bookings migration adds 10 reviewable stays (5 users x 2 approved listings) and rolls back cleanly', async () => {
    const knex = createInMemoryKnex();
    for (const migration of [...MIGRATIONS, seedUnreviewedBookings]) {
        await migration.up(knex);
    }

    const today = dateFromToday(0);
    const {listing: listings, booking: bookings, review: reviews} = knex.tables;
    const unreviewedTargets = ['Ninth Street Arts Residence', 'Athens Street Desert Oasis'];
    const targetListings = listings.filter((l) => unreviewedTargets.includes(l.name));
    assert.equal(targetListings.length, 2);
    for (const l of targetListings) {
        assert.ok(l.approved_on && !l.deleted_on);
    }

    const pastUnreviewed = bookings.filter((b) => {
        if (!targetListings.some((l) => l.listing_id === b.listing_id)) return false;
        if (b.canceled_on || b.check_out_date >= today) return false;
        return !reviews.some((r) => r.booking_id === b.booking_id);
    });
    assert.equal(pastUnreviewed.length, 10);

    for (const l of targetListings) {
        const listBookings = pastUnreviewed.filter((b) => b.listing_id === l.listing_id);
        assert.equal(listBookings.length, 5);
        assert.equal(new Set(listBookings.map((b) => b.user_id)).size, 5);
    }

    const distinctPairs = new Set(pastUnreviewed.map((b) => `${b.listing_id}:${b.user_id}`));
    assert.equal(distinctPairs.size, 10);

    // Ensure no overlaps with existing bookings on either listing
    for (const l of targetListings) {
        const active = bookings
            .filter((b) => b.listing_id === l.listing_id && !b.canceled_on)
            .sort((a, b) => a.check_in_date.localeCompare(b.check_in_date));
        for (let i = 1; i < active.length; i += 1) {
            assert.ok(active[i - 1].check_out_date <= active[i].check_in_date);
        }
    }

    await seedUnreviewedBookings.down(knex);
    assert.equal(
        knex.tables.booking.filter((b) => targetListings.some((l) => l.listing_id === b.listing_id)).length,
        2,
    );
});
