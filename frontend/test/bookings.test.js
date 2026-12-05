import assert from 'node:assert/strict';
import {test} from 'node:test';
import {
    bookingRequestPath, cancelFailureMessage, CANCEL_REQUEST_BODY, groupBookings, nightsBetween, pluralize, rentalPath,
    statusLabel, bookFailureMessage, toBookingRequest, reviewFailureMessage, reviewFormError, reviewRequestPath,
    toReviewRequest,
} from '../src/pages/bookings/bookings.js';

function booking(id, checkInDate, status) {
    return {id, checkInDate, checkOutDate: checkInDate, status};
}

test('builds cancel paths only for well-formed booking ids', () => {
    assert.equal(bookingRequestPath('31'), '/customer/bookings/31');
    for (const id of ['0', '-1', 'abc', '../1', '1/2', '', undefined]) assert.equal(bookingRequestPath(id), null);
    assert.deepEqual(JSON.parse(CANCEL_REQUEST_BODY), {canceled: true});
});

test('links to the rental details page only while the listing is listed', () => {
    assert.equal(rentalPath({id: '13', isListed: true}), '/rentals/13');
    assert.equal(rentalPath({id: '13', isListed: false}), null);
    assert.equal(rentalPath({id: '13/../1', isListed: true}), null);
});

test('groups bookings into sections with upcoming soonest first and the rest newest first', () => {
    const groups = groupBookings([
        booking('1', '2026-10-14', 'past'),
        booking('2', '2026-12-20', 'upcoming'),
        booking('3', '2026-11-10', 'past'),
        booking('4', '2026-11-24', 'in_progress'),
        booking('5', '2026-11-06', 'canceled'),
        booking('6', '2026-12-30', 'canceled'),
        booking('7', '2026-12-01', 'upcoming'),
    ]);
    const ids = (list) => list.map(({id}) => id);
    assert.deepEqual(ids(groups.upcoming), ['4', '7', '2']);
    assert.deepEqual(ids(groups.past), ['3', '1']);
    assert.deepEqual(ids(groups.canceled), ['6', '5']);
});

test('does not mutate the list it groups', () => {
    const list = Object.freeze([booking('2', '2026-12-20', 'upcoming'), booking('1', '2026-12-01', 'upcoming')]);
    assert.doesNotThrow(() => groupBookings(list));
});

test('formats nights, plurals, and status labels', () => {
    assert.equal(nightsBetween('2026-11-10', '2026-11-13'), 3);
    assert.equal(nightsBetween('2026-11-30', '2026-12-01'), 1);
    assert.equal(pluralize(1, 'night'), '1 night');
    assert.equal(pluralize(2, 'guest'), '2 guests');
    assert.equal(statusLabel('in_progress'), 'In progress');
    assert.equal(statusLabel('surprise'), 'Unknown');
});

test('explains cancel failures without guessing at server details', () => {
    assert.match(cancelFailureMessage(404), /could not be found/);
    assert.equal(cancelFailureMessage(409, {message: 'Only upcoming bookings can be canceled.'}), 'Only upcoming bookings can be canceled.');
    assert.equal(cancelFailureMessage(500, {message: 'SQL error'}), 'The booking could not be canceled. Please try again.');
});

test('sends only the trip when booking, never price or owner', () => {
    const stay = {checkInDate: '2026-12-10', checkOutDate: '2026-12-12', checkInTime: '15:00:00', nights: 2, guests: 2, city: 'San Jose'};
    assert.deepEqual(toBookingRequest(13, stay), {listingId: '13', checkInDate: '2026-12-10', checkInTime: '15:00', nights: 2, guests: 2});
    assert.equal('checkInTime' in toBookingRequest('13', {...stay, checkInTime: null}), false);
});

test('explains booking failures from the server response', () => {
    assert.match(bookFailureMessage(404), /no longer available/);
    assert.equal(bookFailureMessage(409, {message: 'These dates are no longer available.'}), 'These dates are no longer available.');
    assert.equal(bookFailureMessage(400, {message: 'Please correct', errors: {checkInDate: 'Choose a check-in date after today.'}}), 'Choose a check-in date after today.');
    assert.equal(bookFailureMessage(500, {message: 'SQL error'}), 'The booking could not be created. Please try again.');
});

test('builds review paths only for well-formed booking ids', () => {
    assert.equal(reviewRequestPath('31'), '/customer/bookings/31/review');
    for (const id of ['0', 'abc', '../1', '', undefined]) assert.equal(reviewRequestPath(id), null);
});

test('sends only the rating and trimmed comment', () => {
    assert.deepEqual(toReviewRequest({rating: 4, comment: '  Great stay \n', extra: true}), {rating: 4, comment: 'Great stay'});
});

test('checks the review form before submitting', () => {
    assert.equal(reviewFormError({rating: 5, comment: 'Lovely'}), null);
    assert.match(reviewFormError({rating: null, comment: 'Lovely'}), /rating/);
    assert.match(reviewFormError({rating: 3, comment: '   '}), /few words/);
    assert.match(reviewFormError({rating: 3, comment: 'x'.repeat(2001)}), /2000/);
    assert.equal(reviewFormError({rating: 3, comment: ` ${'x'.repeat(2000)} `}), null);
});

test('explains review failures from the server response', () => {
    assert.match(reviewFailureMessage(404), /could not be found/);
    assert.equal(reviewFailureMessage(409, {message: 'You have already reviewed this stay.'}), 'You have already reviewed this stay.');
    assert.equal(reviewFailureMessage(400, {errors: {rating: 'Choose a rating from 1 to 5 stars.'}}), 'Choose a rating from 1 to 5 stars.');
    assert.match(reviewFailureMessage(500), /could not be saved/);
});
