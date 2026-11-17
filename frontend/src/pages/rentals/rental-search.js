export const MAX_STAY_NIGHTS = 14;
export const MAX_GUESTS = 50;
export const SEARCH_FIELDS = ['checkInDate', 'checkInTime', 'nights', 'guests', 'availableOnly', 'address', 'city', 'state', 'zipCode', 'latitude', 'longitude'];
export const BACKEND_SEARCH_FIELDS = ['checkInDate', 'checkInTime', 'nights', 'guests', 'availableOnly', 'city', 'state', 'zipCode'];
export const TEXT_LIMITS = {address: 200, city: 100, state: 100, zipCode: 10};
const STAY_FIELDS = ['checkInDate', 'checkInTime', 'nights', 'guests'];

export function createSearchValues(params = new URLSearchParams()) {
    return {
        checkInDate: params.get('checkInDate') || '',
        checkInTime: params.get('checkInTime') || '',
        nights: params.get('nights') || '1',
        guests: params.get('guests') || '1',
        availableOnly: params.get('availableOnly') !== 'false',
        address: params.get('address') || '',
        city: params.get('city') || '',
        state: params.get('state') || '',
        zipCode: params.get('zipCode') || '',
        latitude: params.get('latitude') || '',
        longitude: params.get('longitude') || '',
    };
}

export function hasSearch(params) {
    return params.has('checkInDate');
}

export function isListingId(id) {
    return /^[1-9]\d{0,19}$/.test(id);
}

// The details API rejects location filters, so only the stay travels with the request.
export function toStayQuery(params) {
    if (!hasSearch(params)) return '';
    return new URLSearchParams(STAY_FIELDS.filter((field) => params.has(field)).map((field) => [field, params.get(field)])).toString();
}

export function rentalRequestPath(id, stayQuery) {
    const path = `/customer/rentals/${encodeURIComponent(id)}`;
    return stayQuery ? `${path}?${stayQuery}` : path;
}

// Mirrors the server rules so customers see problems before a request is sent.
export function validateSearch(values, today = localDate()) {
    const errors = {};
    if (!values.checkInDate) errors.checkInDate = 'Choose a check-in date.';
    else if (!/^\d{4}-\d{2}-\d{2}$/.test(values.checkInDate)) errors.checkInDate = 'Enter a valid date.';
    else if (values.checkInDate < today) errors.checkInDate = 'Choose a date that is not in the past.';

    if (values.checkInTime && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(values.checkInTime)) errors.checkInTime = 'Enter a valid time.';
    if (!isWholeNumberBetween(values.nights, 1, MAX_STAY_NIGHTS)) errors.nights = `Stays are 1 to ${MAX_STAY_NIGHTS} nights.`;
    if (!isWholeNumberBetween(values.guests, 1, MAX_GUESTS)) errors.guests = `Enter 1 to ${MAX_GUESTS} guests.`;

    for (const field of ['address', 'city', 'state']) {
        if (values[field] && [...values[field].trim()].length > TEXT_LIMITS[field]) errors[field] = 'This value is too long.';
    }
    if (values.zipCode?.trim() && !/^\d{5}(?:-\d{4})?$/.test(values.zipCode.trim())) errors.zipCode = 'Enter a 5-digit ZIP code or ZIP+4.';
    return errors;
}

// Only filled-in fields are added so shared URLs stay short and readable.
export function toSearchParams(values) {
    const params = new URLSearchParams();
    for (const field of SEARCH_FIELDS) {
        if (field === 'availableOnly') {
            if (!values.availableOnly) params.set('availableOnly', 'false');
            continue;
        }
        const value = String(values[field] ?? '').trim();
        if (value) params.set(field, value);
    }
    return params;
}

export function toBackendQuery(params) {
    const backendParams = new URLSearchParams();
    for (const field of BACKEND_SEARCH_FIELDS) {
        const value = params.get(field);
        if (value !== null && value !== '') {
            backendParams.set(field, value);
        }
    }
    return backendParams.toString();
}

export function formatCents(cents) {
    return new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD', minimumFractionDigits: cents % 100 ? 2 : 0})
        .format(cents / 100);
}

export function formatTime(time) {
    const [hours, minutes] = time.split(':').map(Number);
    const suffix = hours < 12 ? 'AM' : 'PM';
    return `${hours % 12 || 12}:${String(minutes).padStart(2, '0')} ${suffix}`;
}

export function formatWindow({start, end}) {
    if (start.startsWith('00:00') && end >= '23:59') return 'All day';
    return end >= '23:59' ? `${formatTime(start)} – end of day` : `${formatTime(start)} – ${formatTime(end)}`;
}

export function formatStayDate(date) {
    return new Intl.DateTimeFormat('en-US', {dateStyle: 'medium', timeZone: 'UTC'}).format(new Date(`${date}T00:00:00Z`));
}

export function localDate(date = new Date()) {
    const pad = (value) => String(value).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function isWholeNumberBetween(text, min, max) {
    return /^\d+$/.test(String(text).trim()) && Number(text) >= min && Number(text) <= max;
}
