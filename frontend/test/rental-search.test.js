import assert from 'node:assert/strict';
import {test} from 'node:test';
import {
    createSearchValues, formatCents, formatTime, formatWindow, hasSearch, toSearchParams, validateSearch,
} from '../src/pages/rentals/rental-search.js';

const TODAY = '2026-11-01';

function values(overrides = {}) {
    return {...createSearchValues(), checkInDate: '2026-11-10', nights: '3', guests: '2', ...overrides};
}

test('defaults to an empty search with one night and one guest', () => {
    const params = new URLSearchParams();
    assert.equal(hasSearch(params), false);
    assert.deepEqual(createSearchValues(params), {
        checkInDate: '', checkInTime: '', nights: '1', guests: '1', availableOnly: true, city: '', state: '', zipCode: '',
    });
});

test('round-trips search values through URL parameters', () => {
    const search = values({checkInTime: '15:00', city: ' San Jose ', availableOnly: false});
    const params = toSearchParams(search);
    assert.equal(params.toString(), 'checkInDate=2026-11-10&checkInTime=15%3A00&nights=3&guests=2&availableOnly=false&city=San+Jose');
    assert.equal(hasSearch(params), true);
    assert.deepEqual(createSearchValues(params), {...search, city: 'San Jose'});
});

test('validates the search before navigating', () => {
    assert.deepEqual(validateSearch(values(), TODAY), {});
    assert.ok(validateSearch(values({checkInDate: ''}), TODAY).checkInDate);
    assert.ok(validateSearch(values({checkInDate: '2026-10-31'}), TODAY).checkInDate);
    assert.ok(validateSearch(values({nights: '15'}), TODAY).nights);
    assert.ok(validateSearch(values({nights: '0'}), TODAY).nights);
    assert.ok(validateSearch(values({guests: '1.5'}), TODAY).guests);
    assert.ok(validateSearch(values({zipCode: '123'}), TODAY).zipCode);
    assert.deepEqual(validateSearch(values({nights: '14', zipCode: '95113-1234'}), TODAY), {});
});

test('formats prices and times for display', () => {
    assert.equal(formatCents(8900), '$89');
    assert.equal(formatCents(8950), '$89.50');
    assert.equal(formatTime('00:30:00'), '12:30 AM');
    assert.equal(formatTime('15:00:00'), '3:00 PM');
    assert.equal(formatWindow({start: '00:00:00', end: '23:59:59'}), 'All day');
    assert.equal(formatWindow({start: '09:00:00', end: '21:00:00'}), '9:00 AM – 9:00 PM');
});
