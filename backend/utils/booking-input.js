import {formatDate, validateRentalSearch} from './rental-search-input.js';

const ID_PATTERN = /^[1-9]\d{0,19}$/;
const STAY_FIELDS = ['checkInDate', 'checkInTime', 'nights', 'guests'];
const NUMBER_FIELDS = new Set(['nights', 'guests']);
const BOOKING_FIELDS = new Set(['listingId', ...STAY_FIELDS]);

// Price, check-out date, and owner are never accepted from the client; the server derives them.
export function validateBookingRequest(body, today = new Date()) {
    if (body === null || typeof body !== 'object' || Array.isArray(body)) {
        return {stay: null, errors: {body: 'Send the booking details as a JSON object.'}};
    }

    const typeErrors = {};
    for (const name of Object.keys(body)) {
        if (!BOOKING_FIELDS.has(name)) typeErrors[name] = 'This field is not supported.';
    }
    const listingId = typeof body.listingId === 'string' && ID_PATTERN.test(body.listingId) ? body.listingId : null;
    if (!listingId) typeErrors.listingId = 'Choose a valid rental.';

    const query = {};
    for (const name of STAY_FIELDS) {
        const value = body[name];
        if (value === undefined || value === null) continue;
        if (typeof value === 'string' || (NUMBER_FIELDS.has(name) && Number.isInteger(value))) query[name] = String(value);
        else typeErrors[name] = 'Enter a valid value.';
    }

    const {search, errors: stayErrors} = validateRentalSearch(query, today);
    // Search allows a day of slack, but a booking must start after today so it can still be canceled.
    if (!stayErrors.checkInDate && search.checkInDate <= formatDate(today.getTime())) {
        stayErrors.checkInDate = 'Choose a check-in date after today.';
    }

    const errors = {...stayErrors, ...typeErrors};
    if (Object.keys(errors).length) return {stay: null, errors};
    const {checkInDate, checkOutDate, checkInTime, nights, guests} = search;
    return {stay: {listingId, checkInDate, checkOutDate, checkInTime, nights, guests}, errors};
}
