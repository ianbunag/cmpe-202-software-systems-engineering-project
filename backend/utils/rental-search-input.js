export const MAX_STAY_NIGHTS = 14;
export const MAX_GUESTS = 50;
export const MAX_DAYS_AHEAD = 365;

const DAY_MS = 24 * 60 * 60 * 1000;
const TEXT_LIMITS = {city: 100, state: 100};
const ALLOWED_PARAMS = new Set(['checkInDate', 'checkInTime', 'nights', 'guests', 'availableOnly', 'city', 'state', 'zipCode']);
const STAY_PARAMS = new Set(['checkInDate', 'checkInTime', 'nights', 'guests']);

export function validateRentalSearch(query = {}, today = new Date()) {
    const errors = {};
    const search = {};

    for (const name of Object.keys(query)) {
        if (!ALLOWED_PARAMS.has(name)) errors[name] = 'This search parameter is not supported.';
        else if (typeof query[name] !== 'string') errors[name] = 'Provide this search parameter once as text.';
    }
    const value = (name) => (typeof query[name] === 'string' ? query[name].trim() : '');

    const checkInDate = value('checkInDate');
    const checkInDay = parseDate(checkInDate);
    // Allow one day of slack so customers ahead of the server's UTC date are not rejected.
    const earliest = utcDay(today) - DAY_MS;
    if (!checkInDate) errors.checkInDate = 'This field is required.';
    else if (checkInDay === null) errors.checkInDate = 'Enter a date as YYYY-MM-DD.';
    else if (checkInDay < earliest) errors.checkInDate = 'Choose a check-in date that is not in the past.';
    else if (checkInDay > utcDay(today) + MAX_DAYS_AHEAD * DAY_MS) errors.checkInDate = `Choose a check-in date within ${MAX_DAYS_AHEAD} days.`;
    search.checkInDate = checkInDate;

    const checkInTime = value('checkInTime');
    if (checkInTime && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(checkInTime)) errors.checkInTime = 'Enter a time as HH:mm.';
    search.checkInTime = checkInTime ? `${checkInTime}:00` : null;

    search.nights = parseWholeNumber(value('nights'));
    if (!value('nights')) errors.nights = 'This field is required.';
    else if (search.nights === null || search.nights < 1 || search.nights > MAX_STAY_NIGHTS) {
        errors.nights = `Stays must be between 1 and ${MAX_STAY_NIGHTS} nights.`;
    }

    search.guests = parseWholeNumber(value('guests'));
    if (!value('guests')) errors.guests = 'This field is required.';
    else if (search.guests === null || search.guests < 1 || search.guests > MAX_GUESTS) {
        errors.guests = `Enter between 1 and ${MAX_GUESTS} guests.`;
    }

    const availableOnly = value('availableOnly');
    if (availableOnly && !['true', 'false'].includes(availableOnly)) errors.availableOnly = 'Use true or false.';
    search.availableOnly = availableOnly !== 'false';

    for (const [field, limit] of Object.entries(TEXT_LIMITS)) {
        const text = value(field);
        if ([...text].length > limit) errors[field] = 'This value is too long.';
        search[field] = text || null;
    }

    const zipCode = value('zipCode');
    if (zipCode && !/^\d{5}(?:-\d{4})?$/.test(zipCode)) errors.zipCode = 'Enter a 5-digit ZIP code or ZIP+4.';
    search.zipCode = zipCode || null;

    if (checkInDay !== null && search.nights !== null) {
        search.checkOutDate = formatDate(checkInDay + search.nights * DAY_MS);
    }

    return {search, errors};
}

// A details page can be opened without a trip, so the stay is optional as a whole.
export function validateRentalStay(query = {}, today = new Date()) {
    const names = Object.keys(query);
    if (!names.length) return {stay: null, errors: {}};

    const unsupported = names
        .filter((name) => !STAY_PARAMS.has(name))
        .map((name) => [name, 'This parameter is not supported.']);
    const {search, errors} = validateRentalSearch(query, today);
    return {stay: search, errors: {...errors, ...Object.fromEntries(unsupported)}};
}

export function formatDate(milliseconds) {
    return new Date(milliseconds).toISOString().slice(0, 10);
}

export function parseDate(text) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return null;
    const milliseconds = Date.parse(`${text}T00:00:00Z`);
    // Date.parse accepts impossible dates such as 2026-02-30 in some engines, so round-trip to confirm.
    return Number.isNaN(milliseconds) || formatDate(milliseconds) !== text ? null : milliseconds;
}

function parseWholeNumber(text) {
    return /^\d{1,6}$/.test(text) ? Number(text) : null;
}

function utcDay(date) {
    return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}
