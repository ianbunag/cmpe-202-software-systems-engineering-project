import assert from 'node:assert/strict';
import {test} from 'node:test';
import {
    googlePlaceToAddress,
    loadGoogleMapsLibrary,
    loadMapsLibrary,
    loadMarkerLibrary,
    loadPlacesLibrary,
} from '../src/services/google-maps.js';

test('googlePlaceToAddress parses modern Places API Place shape', () => {
    const place = {
        id: 'place_123',
        addressComponents: [
            {types: ['street_number'], longText: '456'},
            {types: ['route'], longText: 'University Ave'},
            {types: ['locality'], longText: 'Palo Alto'},
            {types: ['administrative_area_level_1'], shortText: 'CA'},
            {types: ['postal_code'], longText: '94301'},
            {types: ['postal_code_suffix'], longText: '1234'},
        ],
        location: {
            lat: () => 37.444359,
            lng: () => -122.161102,
        },
    };

    const parsed = googlePlaceToAddress(place);
    assert.deepEqual(parsed, {
        street_address: '456 University Ave',
        city: 'Palo Alto',
        state: 'CA',
        zip_code: '94301-1234',
        latitude: 37.444359,
        longitude: -122.161102,
        place_id: 'place_123',
    });
});

test('googlePlaceToAddress parses legacy PlaceResult shape', () => {
    const place = {
        place_id: 'legacy_place_789',
        address_components: [
            {types: ['street_number'], long_name: '100'},
            {types: ['route'], long_name: 'Market St'},
            {types: ['locality'], long_name: 'San Francisco'},
            {types: ['administrative_area_level_1'], short_name: 'CA'},
            {types: ['postal_code'], long_name: '94105'},
        ],
        geometry: {
            location: {
                lat: 37.7937,
                lng: -122.3965,
            },
        },
    };

    const parsed = googlePlaceToAddress(place);
    assert.deepEqual(parsed, {
        street_address: '100 Market St',
        city: 'San Francisco',
        state: 'CA',
        zip_code: '94105',
        latitude: 37.7937,
        longitude: -122.3965,
        place_id: 'legacy_place_789',
    });
});

test('googlePlaceToAddress handles null or missing components gracefully', () => {
    assert.equal(googlePlaceToAddress(null), null);
    const minimal = googlePlaceToAddress({});
    assert.deepEqual(minimal, {
        street_address: '',
        city: '',
        state: '',
        zip_code: '',
        latitude: null,
        longitude: null,
        place_id: '',
    });
});

test('loads libraries directly when window.google.maps.importLibrary is already present', async () => {
    const loaded = [];
    globalThis.window = {
        google: {
            maps: {
                importLibrary: async (name) => {
                    loaded.push(name);
                    return {library: name};
                },
            },
        },
    };

    const places = await loadPlacesLibrary('dummy-key');
    const maps = await loadMapsLibrary('dummy-key');
    const marker = await loadMarkerLibrary('dummy-key');
    const custom = await loadGoogleMapsLibrary('dummy-key', 'geometry');

    assert.deepEqual(loaded, ['places', 'maps', 'marker', 'geometry']);
    assert.deepEqual(places, {library: 'places'});
    assert.deepEqual(maps, {library: 'maps'});
    assert.deepEqual(marker, {library: 'marker'});
    assert.deepEqual(custom, {library: 'geometry'});

    delete globalThis.window;
});
