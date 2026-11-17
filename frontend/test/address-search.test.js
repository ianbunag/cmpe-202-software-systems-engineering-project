import assert from 'node:assert/strict';
import {setImmediate} from 'node:timers/promises';
import {test} from 'node:test';
import {createAddressSearch} from '../src/pages/listings/address-search.js';

function setup(t, overrides = {}) {
    t.mock.timers.enable({apis: ['setTimeout']});
    const requests = [];
    const states = [];
    const selections = [];
    let loads = 0;
    const places = {
        AutocompleteSessionToken: class {},
        AutocompleteSuggestion: {
            fetchAutocompleteSuggestions: async (request) => {
                requests.push(request);
                return {suggestions: [{placePrediction: {placeId: request.input, text: request.input}}]};
            },
        },
    };
    const controller = createAddressSearch({
        loadPlaces: async () => {loads++; return places;},
        onState: (state) => states.push(state),
        onSelect: (address) => selections.push(address),
        ...overrides,
    });
    t.after(() => controller.dispose());
    return {controller, requests, states, selections, places, get loads() {return loads;}};
}

test('does not load Google or request suggestions before a full 1,000 ms pause', async (t) => {
    const fixture = setup(t);
    fixture.controller.search('123 Main');
    t.mock.timers.tick(999);
    await setImmediate();
    assert.equal(fixture.loads, 0);
    assert.equal(fixture.requests.length, 0);
    t.mock.timers.tick(1);
    await setImmediate();
    assert.equal(fixture.loads, 1);
    assert.equal(fixture.requests.length, 1);
    assert.equal(fixture.requests[0].input, '123 Main');
    assert.deepEqual(fixture.requests[0].includedRegionCodes, ['us']);
    assert.equal(fixture.states.at(-1).options[0].placeId, '123 Main');
});

test('each keystroke restarts the one-second timer and searches only the latest text', async (t) => {
    const {controller, requests} = setup(t);
    controller.search('1');
    t.mock.timers.tick(800);
    controller.search('123');
    t.mock.timers.tick(800);
    controller.search('123 Main');
    t.mock.timers.tick(999);
    await setImmediate();
    assert.equal(requests.length, 0);
    t.mock.timers.tick(1);
    await setImmediate();
    assert.deepEqual(requests.map(({input}) => input), ['123 Main']);
});

test('clearing, dismissing, and unmounting cancel a pending search', async (t) => {
    const {controller, requests} = setup(t);
    controller.search('123');
    t.mock.timers.tick(500);
    controller.search('   ');
    t.mock.timers.tick(1000);
    controller.search('456');
    controller.dismiss();
    t.mock.timers.tick(1000);
    controller.search('789');
    controller.dispose();
    t.mock.timers.tick(1000);
    await setImmediate();
    assert.equal(requests.length, 0);
});

test('typing while the Google library loads prevents the stale request from being sent', async (t) => {
    let resolveLibrary;
    const fixture = setup(t, {loadPlaces: () => new Promise((resolve) => {resolveLibrary = resolve;})});
    fixture.controller.search('old');
    t.mock.timers.tick(1000);
    fixture.controller.search('new');
    resolveLibrary(fixture.places);
    await setImmediate();
    assert.equal(fixture.requests.length, 0);
});

test('stale suggestion responses cannot replace newer results', async (t) => {
    const {controller, places, states} = setup(t);
    const pending = [];
    places.AutocompleteSuggestion.fetchAutocompleteSuggestions = () => new Promise((resolve) => pending.push(resolve));
    controller.search('old');
    t.mock.timers.tick(1000);
    await setImmediate();
    controller.search('new');
    t.mock.timers.tick(1000);
    await setImmediate();
    pending[1]({suggestions: [{placePrediction: {placeId: 'new'}}]});
    await setImmediate();
    pending[0]({suggestions: [{placePrediction: {placeId: 'old'}}]});
    await setImmediate();
    assert.equal(states.at(-1).options[0].placeId, 'new');
});

test('selecting a prediction fills address components and renews the session token', async (t) => {
    const {controller, requests, selections} = setup(t);
    for (const input of ['123', '123 Main']) {
        controller.search(input);
        t.mock.timers.tick(1000);
        await setImmediate();
    }
    assert.equal(requests[0].sessionToken, requests[1].sessionToken);
    let fields;
    const part = (type, longText, shortText = longText) => ({types: [type], longText, shortText});
    await controller.select({toPlace: () => ({
        id: 'selected-place', location: {lat: () => 37.3, lng: () => -121.9},
        addressComponents: [
            part('street_number', '123'), part('route', 'Main Street'), part('locality', 'San Jose'),
            part('administrative_area_level_1', 'California', 'CA'), part('postal_code', '95112'),
        ],
        fetchFields: async (request) => {fields = request.fields;},
    })});
    assert.deepEqual(fields, ['addressComponents', 'location', 'id']);
    assert.deepEqual(selections, [{
        street_address: '123 Main Street', city: 'San Jose', state: 'CA', zip_code: '95112',
        latitude: 37.3, longitude: -121.9, place_id: 'selected-place',
    }]);
    controller.search('456');
    t.mock.timers.tick(1000);
    await setImmediate();
    assert.notEqual(requests[2].sessionToken, requests[1].sessionToken);
});

test('typing after selection prevents late place details from overwriting new input', async (t) => {
    const {controller, selections} = setup(t);
    let resolveDetails;
    const selection = controller.select({toPlace: () => ({fetchFields: () => new Promise((resolve) => {resolveDetails = resolve;})})});
    controller.search('A different address');
    resolveDetails();
    await selection;
    assert.deepEqual(selections, []);
});

test('empty results and API failures leave manual address entry available', async (t) => {
    const {controller, places, states} = setup(t);
    places.AutocompleteSuggestion.fetchAutocompleteSuggestions = async () => ({suggestions: []});
    controller.search('No match');
    t.mock.timers.tick(1000);
    await setImmediate();
    assert.match(states.at(-1).message, /No matching addresses/);
    places.AutocompleteSuggestion.fetchAutocompleteSuggestions = async () => {throw new Error('Network error');};
    controller.search('Try again');
    t.mock.timers.tick(1000);
    await setImmediate();
    assert.equal(states.at(-1).loading, false);
    assert.match(states.at(-1).message, /Enter the address manually/);
});
