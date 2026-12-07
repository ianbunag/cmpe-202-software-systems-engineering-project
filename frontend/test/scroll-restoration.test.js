import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createScrollRestoration} from '../src/services/scroll-restoration.js';

function setup(storage = new Map()) {
    const browser = new EventTarget();
    const observers = new Set();
    browser.document = new EventTarget();
    browser.document.documentElement = {};
    browser.document.body = {};
    browser.history = {state: null, scrollRestoration: 'auto'};
    browser.scrollX = 0;
    browser.scrollY = 0;
    browser.maxY = 4000;
    browser.sessionStorage = {
        getItem: key => storage.get(key) ?? null,
        setItem: (key, value) => storage.set(key, value),
    };
    browser.scrollTo = ({left, top}) => {
        browser.scrollX = left;
        browser.scrollY = Math.min(top, browser.maxY);
    };
    browser.ResizeObserver = class {
        constructor(callback) {
            this.callback = callback;
            observers.add(this);
        }
        observe() {}
        disconnect() { observers.delete(this); }
    };
    const restoration = createScrollRestoration(browser);
    const stop = restoration.start();
    function navigate(key, type) {
        browser.history.state = {key};
        restoration.navigate(key, type);
    }
    function scroll(y, x = 0) {
        browser.scrollTo({left: x, top: y});
        browser.dispatchEvent(new Event('scroll'));
    }
    function resize(maxY) {
        browser.maxY = maxY;
        for (const observer of [...observers]) observer.callback();
    }
    return {browser, navigate, scroll, resize, stop, observers, storage, restoration};
}

test('new links and replace redirects scroll to the top; Back/Forward restore each entry', () => {
    const {browser, navigate, scroll, stop} = setup();
    navigate('first', 'POP');
    scroll(1350, 25);
    navigate('second', 'PUSH');
    assert.equal(browser.scrollY, 0);
    assert.equal(browser.scrollX, 0);
    scroll(450);
    navigate('first', 'POP');
    assert.equal(browser.scrollY, 1350);
    assert.equal(browser.scrollX, 25);
    navigate('second', 'POP');
    assert.equal(browser.scrollY, 450);
    navigate('redirect', 'REPLACE');
    assert.equal(browser.scrollY, 0);
    stop();
});

test('entries at the same URL retain independent positions, including the initial entry', () => {
    const {browser, navigate, scroll, stop, restoration} = setup();
    restoration.navigate('default', 'POP');
    scroll(210);
    navigate('visit-again', 'PUSH');
    scroll(920);
    browser.history.state = null;
    restoration.navigate('default', 'POP');
    assert.equal(browser.scrollY, 210);
    navigate('visit-again', 'POP');
    assert.equal(browser.scrollY, 920);
    stop();
});

test('a shorter destination cannot overwrite the outgoing position before the route effect', () => {
    const {browser, navigate, scroll, stop, restoration} = setup();
    navigate('long-page', 'POP');
    scroll(1900);
    // History changes before React commits the new page and runs its layout effects.
    browser.history.state = {key: 'short-page'};
    browser.maxY = 100;
    scroll(100);
    restoration.navigate('short-page', 'PUSH');
    browser.maxY = 4000;
    navigate('long-page', 'POP');
    assert.equal(browser.scrollY, 1900);
    stop();
});

test('Back waits for asynchronous content instead of losing a clamped saved position', () => {
    const {browser, navigate, scroll, resize, observers, stop} = setup();
    navigate('listing', 'POP');
    scroll(2200);
    navigate('other', 'PUSH');
    browser.maxY = 100;
    navigate('listing', 'POP');
    assert.equal(browser.scrollY, 100);
    assert.equal(observers.size, 1);
    browser.dispatchEvent(new Event('scroll'));
    resize(1200);
    assert.equal(browser.scrollY, 1200);
    resize(3000);
    assert.equal(browser.scrollY, 2200);
    assert.equal(observers.size, 0);
    navigate('other', 'POP');
    navigate('listing', 'POP');
    assert.equal(browser.scrollY, 2200);
    stop();
});

for (const event of ['pointerdown', 'wheel', 'touchstart', 'keydown']) {
    test(`${event} cancels pending restoration so late content does not move the user`, () => {
        const {browser, navigate, scroll, resize, observers, stop} = setup();
        navigate('listing', 'POP');
        scroll(1500);
        navigate('other', 'PUSH');
        browser.maxY = 100;
        navigate('listing', 'POP');
        browser.dispatchEvent(new Event(event));
        scroll(50);
        resize(3000);
        assert.equal(browser.scrollY, 50);
        assert.equal(observers.size, 0);
        navigate('other', 'POP');
        navigate('listing', 'POP');
        assert.equal(browser.scrollY, 50);
        stop();
    });
}

test('navigating away cancels unfinished restoration', () => {
    const {browser, navigate, scroll, resize, observers, stop} = setup();
    navigate('listing', 'POP');
    scroll(2000);
    navigate('other', 'PUSH');
    browser.maxY = 0;
    navigate('listing', 'POP');
    navigate('third', 'PUSH');
    resize(4000);
    assert.equal(browser.scrollY, 0);
    assert.equal(observers.size, 0);
    stop();
});

test('session storage restores positions after reload, including a pending restoration', () => {
    const first = setup();
    first.navigate('listing', 'POP');
    first.scroll(1700);
    first.navigate('other', 'PUSH');
    first.browser.maxY = 0;
    first.navigate('listing', 'POP');
    first.browser.dispatchEvent(new Event('pagehide'));
    first.stop();
    const reloaded = setup(first.storage);
    reloaded.navigate('listing', 'POP');
    assert.equal(reloaded.browser.scrollY, 1700);
    reloaded.stop();
});

test('disabled or malformed storage does not interrupt navigation', () => {
    const malformed = setup(new Map([['bayjbnb:scroll-positions', '{bad json']]));
    malformed.navigate('listing', 'POP');
    assert.equal(malformed.browser.scrollY, 0);
    malformed.stop();
    const disabled = setup();
    disabled.stop();
    disabled.browser.sessionStorage = {
        getItem() { throw new Error('disabled'); },
        setItem() { throw new Error('disabled'); },
    };
    const stop = disabled.restoration.start();
    disabled.navigate('listing', 'PUSH');
    disabled.scroll(450);
    disabled.navigate('other', 'PUSH');
    disabled.navigate('listing', 'POP');
    assert.equal(disabled.browser.scrollY, 450);
    stop();
});

test('invalid coordinates are ignored and stored history is bounded', () => {
    const storage = new Map([['bayjbnb:scroll-positions', JSON.stringify([
        ['negative', {x: 0, y: -1}], ['invalid', {x: null, y: 100}], null,
    ])]]);
    const {browser, navigate, stop} = setup(storage);
    navigate('negative', 'POP');
    assert.equal(browser.scrollY, 0);
    for (let index = 0; index < 120; index++) navigate(`entry-${index}`, 'PUSH');
    const entries = JSON.parse(storage.get('bayjbnb:scroll-positions'));
    assert.equal(entries.length, 100);
    assert.equal(entries[0][0], 'entry-20');
    stop();
});

test('unmount restores native history behavior and removes pending observers and listeners', () => {
    const {browser, navigate, scroll, observers, stop, storage} = setup();
    assert.equal(browser.history.scrollRestoration, 'manual');
    navigate('listing', 'POP');
    scroll(1900);
    navigate('other', 'PUSH');
    browser.maxY = 0;
    navigate('listing', 'POP');
    assert.equal(observers.size, 1);
    stop();
    assert.equal(observers.size, 0);
    assert.equal(browser.history.scrollRestoration, 'auto');
    const before = storage.get('bayjbnb:scroll-positions');
    browser.dispatchEvent(new Event('wheel'));
    scroll(0);
    browser.dispatchEvent(new Event('pagehide'));
    assert.equal(storage.get('bayjbnb:scroll-positions'), before);
});
