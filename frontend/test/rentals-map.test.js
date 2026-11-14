import assert from 'node:assert/strict';
import {test} from 'node:test';
import {
    createInfoWindowContent,
    getValidCoordinates,
} from '../src/pages/rentals/rentals-map-utils.js';

test('getValidCoordinates extracts finite numeric coordinates', () => {
    const valid = {
        id: '1',
        address: {
            streetAddress: '123 Market St',
            city: 'San Francisco',
            state: 'CA',
            zipCode: '94105',
            latitude: 37.7937,
            longitude: -122.3965,
        },
    };

    assert.deepEqual(getValidCoordinates(valid), {lat: 37.7937, lng: -122.3965});
});

test('getValidCoordinates rejects invalid, missing, or non-finite coordinates', () => {
    assert.equal(getValidCoordinates(null), null);
    assert.equal(getValidCoordinates({}), null);
    assert.equal(getValidCoordinates({address: null}), null);
    assert.equal(getValidCoordinates({address: {latitude: null, longitude: -122.1}}), null);
    assert.equal(getValidCoordinates({address: {latitude: 37.1, longitude: null}}), null);
    assert.deepEqual(getValidCoordinates({address: {latitude: '37.1', longitude: '-122.1'}}), {lat: 37.1, lng: -122.1});
    assert.equal(getValidCoordinates({address: {latitude: 'invalid', longitude: '-122.1'}}), null);
    assert.equal(getValidCoordinates({address: {latitude: NaN, longitude: -122.1}}), null);
    assert.equal(getValidCoordinates({address: {latitude: 37.1, longitude: Infinity}}), null);
});

test('createInfoWindowContent formats rental title, address, and pricing safely', () => {
    const rental = {
        name: 'Cozy Cottage & Cabin <Special>',
        costCents: 15000,
        address: {
            streetAddress: '100 Main St',
            city: 'San Jose',
            state: 'CA',
            zipCode: '95112',
        },
    };

    const html = createInfoWindowContent(rental);

    // Escapes special characters
    assert.ok(html.includes('Cozy Cottage &amp; Cabin &lt;Special&gt;'));
    assert.ok(!html.includes('<Special>'));

    // Includes formatted address
    assert.ok(html.includes('100 Main St, San Jose, CA 95112'));

    // Includes formatted nightly rate
    assert.ok(html.includes('$150'));
    assert.ok(html.includes('/ night'));
});

test('createInfoWindowContent handles missing address components gracefully', () => {
    const rental = {
        name: 'Simple Room',
        costCents: 8550,
        address: null,
    };

    const html = createInfoWindowContent(rental);
    assert.ok(html.includes('Simple Room'));
    assert.ok(html.includes('$85.50'));
});
