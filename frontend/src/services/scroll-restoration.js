const STORAGE_KEY = 'bayjbnb:scroll-positions';
const MAX_ENTRIES = 100;

function validPosition(position) {
    return position && ['x', 'y'].every(axis =>
        Number.isFinite(position[axis]) && position[axis] >= 0);
}

// Keep positions by history entry: visiting the same URL twice is two visits.
export function createScrollRestoration(browser) {
    const positions = new Map();
    let activeKey;
    let pending;
    let observer;
    let previousRestoration;

    function remember(key, position) {
        positions.delete(key);
        positions.set(key, position);
        if (positions.size > MAX_ENTRIES) positions.delete(positions.keys().next().value);
    }

    function persist() {
        try {
            browser.sessionStorage.setItem(STORAGE_KEY, JSON.stringify([...positions]));
        } catch {
            // Storage may be disabled or full; in-memory restoration still works.
        }
    }

    function record() {
        // A route's shorter loading screen can clamp scroll before its layout effect.
        // Do not attribute that scroll to the history entry we just left.
        const historyKey = browser.history.state?.key || 'default';
        if (activeKey && activeKey === historyKey && !pending) {
            remember(activeKey, {x: browser.scrollX, y: browser.scrollY});
        }
    }

    function cancelRestore() {
        pending = undefined;
        observer?.disconnect();
        observer = undefined;
    }

    function restore() {
        if (!pending) return;
        const {x, y} = pending;
        browser.scrollTo({left: x, top: y, behavior: 'instant'});
        if (Math.abs(browser.scrollX - x) < 1 && Math.abs(browser.scrollY - y) < 1) {
            cancelRestore();
        }
    }

    function interact() {
        // Late data or images must not move the page after the user takes over.
        cancelRestore();
        record();
    }

    function save() {
        record();
        persist();
    }

    function start() {
        try {
            const stored = JSON.parse(browser.sessionStorage.getItem(STORAGE_KEY));
            if (Array.isArray(stored)) {
                for (const entry of stored.slice(-MAX_ENTRIES)) {
                    if (Array.isArray(entry) && typeof entry[0] === 'string' && validPosition(entry[1])) {
                        remember(entry[0], entry[1]);
                    }
                }
            }
        } catch {
            // Ignore invalid or unavailable session storage.
        }
        previousRestoration = browser.history.scrollRestoration;
        browser.history.scrollRestoration = 'manual';
        browser.addEventListener('scroll', record, {passive: true});
        browser.addEventListener('pagehide', save);
        browser.addEventListener('resize', restore);
        browser.document.addEventListener('load', restore, true);
        for (const event of ['pointerdown', 'wheel', 'touchstart', 'keydown']) {
            browser.addEventListener(event, interact, {passive: true, capture: true});
        }

        return () => {
            save();
            cancelRestore();
            browser.removeEventListener('scroll', record);
            browser.removeEventListener('pagehide', save);
            browser.removeEventListener('resize', restore);
            browser.document.removeEventListener('load', restore, true);
            for (const event of ['pointerdown', 'wheel', 'touchstart', 'keydown']) {
                browser.removeEventListener(event, interact, true);
            }
            browser.history.scrollRestoration = previousRestoration;
        };
    }

    function navigate(key, navigationType) {
        cancelRestore();
        activeKey = key;
        const target = navigationType === 'POP' && positions.has(key)
            ? positions.get(key)
            : {x: 0, y: 0};
        remember(key, target);
        pending = target;
        if (browser.ResizeObserver) {
            observer = new browser.ResizeObserver(restore);
            observer.observe(browser.document.documentElement);
            observer.observe(browser.document.body);
        }
        restore();
        persist();
    }

    return {start, navigate};
}
