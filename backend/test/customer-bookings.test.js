import assert from 'node:assert/strict';
import {once} from 'node:events';
import {test} from 'node:test';
import express from 'express';
import errorHandler from '../middlewares/error-handler.js';
import {createCustomerRouter} from '../routes/customer.js';
import {BOOK_OUTCOMES, bookingStatus, CANCEL_OUTCOMES, REVIEW_OUTCOMES, toBooking} from '../services/bookings.js';
import {validateBookingRequest} from '../utils/booking-input.js';
import {validateReviewRequest} from '../utils/review-input.js';

const TODAY = '2026-11-25';
const BOOKING = {
    id: '31', listing: {id: '13', name: 'Loft', city: 'San Jose', state: 'CA', isListed: true},
    checkInDate: '2026-12-01', checkOutDate: '2026-12-03', canceledOn: null,
    guests: 2, totalCostCents: 17800, status: 'upcoming', canCancel: true, review: null, canReview: false,
};

async function fixture(t, bookings = {}) {
    const calls = [];
    const authenticate = (req, res, next) => {
        if (req.headers.authorization !== 'Bearer test-customer') return res.status(403).json({success: false});
        req.user = {userId: 7, role: 'customer'};
        next();
    };
    const app = express();
    app.use(express.json());
    app.use('/customer', createCustomerRouter({
        database: {},
        authenticate,
        today: () => new Date(`${TODAY}T23:30:00Z`),
        rentals: {},
        bookings: {
            listBookings: async (database, userId, today) => {
                calls.push({userId, today});
                return [BOOKING];
            },
            cancelBooking: async (database, userId, bookingId, today) => {
                calls.push({userId, bookingId, today});
                return bookingId === '31' ? {outcome: CANCEL_OUTCOMES.canceled, booking: BOOKING} : {outcome: CANCEL_OUTCOMES.notFound};
            },
            createBooking: async (database, userId, stay, today) => {
                calls.push({userId, stay, today});
                return {outcome: BOOK_OUTCOMES.booked, booking: BOOKING};
            },
            reviewBooking: async (database, userId, bookingId, review, today) => {
                calls.push({userId, bookingId, review, today});
                return bookingId === '31' ? {outcome: REVIEW_OUTCOMES.reviewed, booking: REVIEWED} : {outcome: REVIEW_OUTCOMES.notFound};
            },
            ...bookings,
        },
    }));
    app.use(errorHandler);
    const server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    t.after(() => new Promise((resolve) => {server.closeAllConnections(); server.close(resolve);}));
    const base = `http://127.0.0.1:${server.address().port}/customer`;
    const request = (path, {token = 'test-customer', method = 'GET', body} = {}) => fetch(`${base}${path}`, {
        method,
        headers: {Authorization: `Bearer ${token}`, ...(body === undefined ? {} : {'Content-Type': 'application/json'})},
        body: body === undefined ? undefined : JSON.stringify(body),
    });
    const cancel = (id, body = {canceled: true}, options = {}) => request(`/bookings/${id}`, {method: 'PATCH', body, ...options});
    const book = (body, options = {}) => request('/bookings', {method: 'POST', body, ...options});
    const review = (id, body, options = {}) => request(`/bookings/${id}/review`, {method: 'POST', body, ...options});
    return {request, cancel, book, review, calls};
}

test('lists only the signed-in customer\'s bookings using the UTC date', async (t) => {
    const {request, calls} = await fixture(t);
    const response = await request('/bookings');
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
    assert.deepEqual(await response.json(), {success: true, bookings: [BOOKING]});
    assert.deepEqual(calls, [{userId: 7, today: TODAY}]);
});

test('rejects other roles before touching bookings', async (t) => {
    const {request, cancel, calls} = await fixture(t);
    assert.equal((await request('/bookings', {token: 'host'})).status, 403);
    assert.equal((await cancel('31', undefined, {token: 'host'})).status, 403);
    assert.equal(calls.length, 0);
});

test('cancels an owned upcoming booking with the user id from the token', async (t) => {
    const {cancel, calls} = await fixture(t);
    const response = await cancel('31');
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {success: true, booking: BOOKING});
    assert.deepEqual(calls, [{userId: 7, bookingId: '31', today: TODAY}]);
});

test('returns the same 404 for unknown, other customers\', and malformed booking ids', async (t) => {
    const {cancel, calls} = await fixture(t);
    const responses = await Promise.all(['99', '0', 'abc', '1e3', '-1', '123456789012345678901'].map((id) => cancel(id)));
    const bodies = await Promise.all(responses.map((response) => response.json()));
    assert.deepEqual(responses.map(({status}) => status), [404, 404, 404, 404, 404, 404]);
    assert.ok(bodies.every((body) => body.message === 'Booking not found.'));
    // Only the well-formed id reaches the service.
    assert.deepEqual(calls.map(({bookingId}) => bookingId), ['99']);
});

test('rejects payloads other than {canceled: true} before querying', async (t) => {
    const {request, cancel, calls} = await fixture(t);
    const payloads = [{}, {canceled: 'true'}, {canceled: false}, {canceled: true, userId: 1}, [true], null];
    for (const body of payloads) {
        assert.equal((await cancel('31', body)).status, 400, JSON.stringify(body));
    }
    assert.equal((await request('/bookings/31', {method: 'PATCH'})).status, 400);
    assert.equal(calls.length, 0);
});

test('returns 409 with a clear message when the booking is not active', async (t) => {
    const canceled = {...BOOKING, status: 'canceled', canCancel: false};
    const started = {...BOOKING, status: 'in_progress', canCancel: false};
    const outcomes = {'31': {outcome: CANCEL_OUTCOMES.alreadyCanceled, booking: canceled}, '32': {outcome: CANCEL_OUTCOMES.notActive, booking: started}};
    const {cancel} = await fixture(t, {cancelBooking: async (database, userId, bookingId) => outcomes[bookingId]});

    const already = await cancel('31');
    assert.equal(already.status, 409);
    assert.match((await already.json()).message, /already been canceled/);

    const inactive = await cancel('32');
    assert.equal(inactive.status, 409);
    assert.match((await inactive.json()).message, /Only upcoming bookings/);
});

test('hides database errors behind a generic 500', async (t) => {
    const failure = Object.assign(new Error('SELECT * FROM booking failed'), {code: 'ER_FAKE'});
    const {request, cancel} = await fixture(t, {
        listBookings: async () => {throw failure;},
        cancelBooking: async () => {throw failure;},
    });
    t.mock.method(console, 'error', () => {});

    for (const response of [await request('/bookings'), await cancel('31')]) {
        assert.equal(response.status, 500);
        const text = await response.text();
        assert.doesNotMatch(text, /SELECT|ER_FAKE/);
    }
});

test('classifies bookings against today', () => {
    const stay = {checkInDate: '2026-11-25', checkOutDate: '2026-11-27', canceledOn: null};
    assert.equal(bookingStatus({...stay, checkInDate: '2026-11-26'}, TODAY), 'upcoming');
    // Check-in today means the stay has started and can no longer be canceled.
    assert.equal(bookingStatus(stay, TODAY), 'in_progress');
    assert.equal(bookingStatus({...stay, checkInDate: '2026-11-20', checkOutDate: TODAY}, TODAY), 'past');
    assert.equal(bookingStatus({...stay, checkInDate: '2026-12-01', canceledOn: '2026-11-01T00:00:00.000Z'}, TODAY), 'canceled');
});

test('shapes a booking row without internal fields', () => {
    const row = {
        booking_id: 31, listing_id: 13, listing_name: 'Loft', listing_city: 'San Jose', listing_state: 'CA',
        listing_visible: 0, check_in_date: '2026-12-01', check_out_date: '2026-12-03',
        number_of_guests: 2, cost_cents: '17800', canceled_on: null,
    };
    assert.deepEqual(toBooking(row, TODAY), {...BOOKING, listing: {...BOOKING.listing, isListed: false}});
    assert.equal(toBooking({...row, canceled_on: new Date('2026-11-20T10:00:00Z')}, TODAY).canceledOn, '2026-11-20T10:00:00.000Z');
});

const BOOK_BODY = {listingId: '13', checkInDate: '2026-12-01', nights: 2, guests: 2};

test('books a stay for the token user with server-derived check-out date', async (t) => {
    const {book, calls} = await fixture(t);
    const response = await book({...BOOK_BODY, checkInTime: '15:00'});
    assert.equal(response.status, 201);
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
    assert.deepEqual(await response.json(), {success: true, booking: BOOKING});
    assert.deepEqual(calls, [{
        userId: 7,
        stay: {listingId: '13', checkInDate: '2026-12-01', checkOutDate: '2026-12-03', checkInTime: '15:00:00', nights: 2, guests: 2},
        today: TODAY,
    }]);
});

test('rejects invalid booking requests before querying', async (t) => {
    const {book, calls} = await fixture(t);
    const invalid = [
        {...BOOK_BODY, costCents: 1},
        {...BOOK_BODY, userId: 3},
        {...BOOK_BODY, listingId: 13},
        {...BOOK_BODY, listingId: '../13'},
        {...BOOK_BODY, checkInDate: TODAY},
        {...BOOK_BODY, nights: 15},
        {...BOOK_BODY, guests: 0},
        {...BOOK_BODY, nights: 1.5},
        [BOOK_BODY],
    ];
    for (const body of invalid) {
        assert.equal((await book(body)).status, 400, JSON.stringify(body));
    }
    assert.equal(calls.length, 0);
});

test('returns 404 for a hidden listing and 409 when the stay is unavailable', async (t) => {
    const outcomes = {'13': BOOK_OUTCOMES.notFound, '14': BOOK_OUTCOMES.datesTaken, '15': BOOK_OUTCOMES.tooManyGuests, '16': BOOK_OUTCOMES.scheduleClosed};
    const {book} = await fixture(t, {createBooking: async (database, userId, stay) => ({outcome: outcomes[stay.listingId]})});

    const hidden = await book(BOOK_BODY);
    assert.equal(hidden.status, 404);
    assert.equal((await hidden.json()).message, 'Rental not found.');
    for (const [listingId, pattern] of [['14', /no longer available/], ['15', /that many guests/], ['16', /not accepting check-ins/]]) {
        const response = await book({...BOOK_BODY, listingId});
        assert.equal(response.status, 409);
        assert.match((await response.json()).message, pattern);
    }
});

test('rejects other roles and hides booking failures', async (t) => {
    const {book, calls} = await fixture(t, {createBooking: async () => {throw Object.assign(new Error('INSERT failed'), {code: 'ER_FAKE'});}});
    assert.equal((await book(BOOK_BODY, {token: 'host'})).status, 403);
    assert.equal(calls.length, 0);
    t.mock.method(console, 'error', () => {});
    const failed = await book(BOOK_BODY);
    assert.equal(failed.status, 500);
    assert.doesNotMatch(await failed.text(), /INSERT|ER_FAKE/);
});

test('validates booking input with check-in after today', () => {
    const today = new Date(`${TODAY}T08:00:00Z`);
    assert.deepEqual(validateBookingRequest({...BOOK_BODY, nights: '2', guests: '2'}, today).stay, {
        listingId: '13', checkInDate: '2026-12-01', checkOutDate: '2026-12-03', checkInTime: null, nights: 2, guests: 2,
    });
    assert.equal(validateBookingRequest({...BOOK_BODY, checkInDate: '2026-11-26'}, today).stay.checkInDate, '2026-11-26');
    assert.match(validateBookingRequest({...BOOK_BODY, checkInDate: TODAY}, today).errors.checkInDate, /after today/);
    assert.ok(validateBookingRequest({...BOOK_BODY, checkInTime: '25:00'}, today).errors.checkInTime);
    assert.ok(validateBookingRequest({listingId: '13'}, today).errors.nights);
    assert.ok(validateBookingRequest(null, today).errors.body);
});

const REVIEW_BODY = {rating: 4, comment: 'Quiet street and a comfy bed.'};
const REVIEWED = {
    ...BOOKING, checkInDate: '2026-11-20', checkOutDate: '2026-11-22', status: 'past', canCancel: false,
    review: {...REVIEW_BODY, createdAt: '2026-11-25T10:00:00.000Z'}, canReview: false,
};

test('reviews an owned booking with the user id from the token and a trimmed comment', async (t) => {
    const {review, calls} = await fixture(t);
    const response = await review('31', {...REVIEW_BODY, comment: `  ${REVIEW_BODY.comment}\n`});
    assert.equal(response.status, 201);
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
    assert.deepEqual(await response.json(), {success: true, booking: REVIEWED});
    assert.deepEqual(calls, [{userId: 7, bookingId: '31', review: REVIEW_BODY, today: TODAY}]);
});

test('rejects review payloads with bad fields before querying', async (t) => {
    const {review, calls} = await fixture(t);
    const invalid = [
        {comment: 'Nice'},
        {...REVIEW_BODY, rating: 0},
        {...REVIEW_BODY, rating: 6},
        {...REVIEW_BODY, rating: 4.5},
        {...REVIEW_BODY, rating: '4'},
        {...REVIEW_BODY, comment: '   '},
        {...REVIEW_BODY, comment: 42},
        {...REVIEW_BODY, comment: 'x'.repeat(2001)},
        {...REVIEW_BODY, userId: 3},
        {...REVIEW_BODY, listingId: '13'},
        [REVIEW_BODY],
        null,
    ];
    for (const body of invalid) {
        assert.equal((await review('31', body)).status, 400, JSON.stringify(body));
    }
    assert.equal((await review('31', undefined)).status, 400);
    assert.equal(calls.length, 0);
});

test('returns the same 404 for unknown, other customers\', and malformed bookings when reviewing', async (t) => {
    const {review, calls} = await fixture(t);
    const responses = await Promise.all(['99', '0', 'abc', '-1'].map((id) => review(id, REVIEW_BODY)));
    assert.deepEqual(responses.map(({status}) => status), [404, 404, 404, 404]);
    assert.deepEqual(calls.map(({bookingId}) => bookingId), ['99']);
});

test('returns 409 for duplicate and ineligible reviews', async (t) => {
    const outcomes = {'31': REVIEW_OUTCOMES.alreadyReviewed, '32': REVIEW_OUTCOMES.notEligible};
    const {review} = await fixture(t, {
        reviewBooking: async (database, userId, bookingId) => ({outcome: outcomes[bookingId], booking: BOOKING}),
    });
    const duplicate = await review('31', REVIEW_BODY);
    assert.equal(duplicate.status, 409);
    assert.match((await duplicate.json()).message, /already reviewed/);
    const ineligible = await review('32', REVIEW_BODY);
    assert.equal(ineligible.status, 409);
    assert.match((await ineligible.json()).message, /Only completed stays/);
});

test('rejects other roles and hides review failures', async (t) => {
    const {review, calls} = await fixture(t, {reviewBooking: async () => {throw Object.assign(new Error('INSERT INTO review'), {code: 'ER_FAKE'});}});
    assert.equal((await review('31', REVIEW_BODY, {token: 'host'})).status, 403);
    assert.equal(calls.length, 0);
    t.mock.method(console, 'error', () => {});
    const failed = await review('31', REVIEW_BODY);
    assert.equal(failed.status, 500);
    assert.doesNotMatch(await failed.text(), /INSERT|ER_FAKE/);
});

test('allows a review only for a completed, listed, unreviewed stay', () => {
    const row = {
        booking_id: 31, listing_id: 13, listing_name: 'Loft', listing_city: 'San Jose', listing_state: 'CA',
        listing_visible: 1, check_in_date: '2026-11-20', check_out_date: '2026-11-22',
        number_of_guests: 2, cost_cents: '17800', canceled_on: null, review_rating: null,
    };
    assert.equal(toBooking(row, TODAY).canReview, true);
    // Check-out today means the stay is over.
    assert.equal(toBooking({...row, check_out_date: TODAY}, TODAY).canReview, true);
    assert.equal(toBooking({...row, check_out_date: '2026-11-26'}, TODAY).canReview, false);
    assert.equal(toBooking({...row, canceled_on: new Date('2026-11-19T00:00:00Z')}, TODAY).canReview, false);
    assert.equal(toBooking({...row, listing_visible: 0}, TODAY).canReview, false);

    const reviewed = toBooking({
        ...row, review_rating: 5, review_comment: 'Great', review_created_at: new Date('2026-11-23T08:00:00Z'),
    }, TODAY);
    assert.equal(reviewed.canReview, false);
    assert.deepEqual(reviewed.review, {rating: 5, comment: 'Great', createdAt: '2026-11-23T08:00:00.000Z'});
});

test('validates review input', () => {
    assert.deepEqual(validateReviewRequest({rating: 5, comment: ' Lovely '}), {review: {rating: 5, comment: 'Lovely'}, errors: {}});
    assert.deepEqual(validateReviewRequest({rating: 1, comment: 'x'.repeat(2000)}).review.comment.length, 2000);
    assert.match(validateReviewRequest({rating: 3, comment: 'x'.repeat(2001)}).errors.comment, /2000/);
    assert.ok(validateReviewRequest({comment: 'ok'}).errors.rating);
    assert.ok(validateReviewRequest({rating: 3}).errors.comment);
    assert.ok(validateReviewRequest({rating: 3, comment: 'ok', bookingId: '1'}).errors.bookingId);
    assert.ok(validateReviewRequest('rating=5').errors.body);
});
