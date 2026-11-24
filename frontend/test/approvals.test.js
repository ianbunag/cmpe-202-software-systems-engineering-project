import assert from 'node:assert/strict';
import {test} from 'node:test';
import {
    ACTION_ERROR, DECISIONS, formatAddress, formatContact, formatGuests, formatHours, formatNightlyCost,
    formatSubmitted, interpretReviewResponse, photoList, queueSummary, reviewPath,
} from '../src/pages/approvals/approvals.js';

function listing(overrides = {}) {
    return {
        listing_id: 12, name: 'Cabin', street_address: '1 Main St', city: 'San Jose', state: 'CA', zip_code: '95112',
        phone_number: '+1 (408) 555-0100', email: null, check_in_time: '15:00:00', check_out_time: '11:00:00',
        operating_hours_start: null, operating_hours_end: null, photo_ids: [], ...overrides,
    };
}

test('builds review paths for each decision and rejects unknown ones', () => {
    assert.equal(reviewPath('12', 'approve'), '/admin/approvals/12/approve');
    assert.equal(reviewPath(12, 'reject'), '/admin/approvals/12/reject');
    assert.throws(() => reviewPath('12', 'publish'), RangeError);
    assert.throws(() => reviewPath('12', 'constructor'), RangeError);
});

test('maps photo ids to admin photo urls the photo viewer can load', () => {
    assert.deepEqual(photoList(listing({photo_ids: ['4', '9']})), [
        {id: '4', url: '/admin/listings/12/photos/4'},
        {id: '9', url: '/admin/listings/12/photos/9'},
    ]);
    assert.deepEqual(photoList(listing()), []);
});

test('formats the address, contact and guests', () => {
    assert.equal(formatAddress(listing()), '1 Main St, San Jose, CA 95112');
    assert.equal(formatContact(listing()), '+1 (408) 555-0100');
    assert.equal(formatContact(listing({email: 'cabin@example.com'})), '+1 (408) 555-0100 · cabin@example.com');
    assert.equal(formatGuests(1), 'Up to 1 guest');
    assert.equal(formatGuests(4), 'Up to 4 guests');
});

test('formats hours with and without host operating hours', () => {
    assert.equal(formatHours(listing()), 'Check-in 3:00 PM · Check-out 11:00 AM');
    assert.equal(
        formatHours(listing({operating_hours_start: '09:00:00', operating_hours_end: '17:30:00'})),
        'Check-in 3:00 PM · Check-out 11:00 AM · Host available 9:00 AM – 5:30 PM',
    );
});

test('formats the nightly cost', () => {
    assert.equal(formatNightlyCost(12500), '$125 / night');
    assert.equal(formatNightlyCost(12550), '$125.50 / night');
});

test('formats the submitted date and tolerates missing values', () => {
    assert.equal(formatSubmitted('2026-11-01T10:30:00.000Z', 'UTC'), 'Nov 1, 2026');
    assert.equal(formatSubmitted(null), 'Unknown');
    assert.equal(formatSubmitted('not a date'), 'Unknown');
});

test('summarises the queue size', () => {
    assert.equal(queueSummary(0), 'No listings are waiting for review.');
    assert.equal(queueSummary(1), '1 listing waiting for review, oldest first.');
    assert.equal(queueSummary(3), '3 listings waiting for review, oldest first.');
});

test('a successful review removes the listing and says what happened', () => {
    const response = {ok: true, status: 200};
    assert.deepEqual(interpretReviewResponse(response, {success: true}, {name: 'Cabin', decision: 'approve'}), {
        removeFromQueue: true, severity: 'success', message: DECISIONS.approve.success('Cabin'),
    });
    assert.match(interpretReviewResponse(response, {success: true}, {name: 'Cabin', decision: 'reject'}).message, /Rejected “Cabin”/);
});

test('a listing someone else already handled is dropped with an explanation', () => {
    for (const status of [404, 409]) {
        const result = interpretReviewResponse({ok: false, status}, {success: false, message: 'x'}, {name: 'Cabin', decision: 'approve'});
        assert.equal(result.removeFromQueue, true);
        assert.equal(result.severity, 'info');
        assert.match(result.message, /no longer waiting for review/);
    }
});

test('other failures keep the listing in the queue and surface the server message', () => {
    const failed = interpretReviewResponse({ok: false, status: 500}, {success: false, message: 'Try again soon.'}, {name: 'Cabin', decision: 'reject'});
    assert.deepEqual(failed, {removeFromQueue: false, severity: 'error', message: 'Try again soon.'});
    assert.equal(interpretReviewResponse({ok: false, status: 500}, null, {name: 'Cabin', decision: 'reject'}).message, ACTION_ERROR);
});