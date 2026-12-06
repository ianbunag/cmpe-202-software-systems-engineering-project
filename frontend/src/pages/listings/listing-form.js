import {toAvailabilityInput, validateAvailability} from './listing-availability.js';

export const FIELD_LIMITS = {
    name: 200,
    description: 65535,
    amenities: 65535,
    street_address: 250,
    city: 100,
    state: 100,
    zip_code: 20,
    phone_number: 30,
    email: 255,
    place_id: 255,
};

export const PHOTO_LIMITS = {
    count: 10,
    size: 5 * 1024 * 1024,
    types: ['image/jpeg', 'image/png', 'image/webp'],
};

export function createListingValues() {
    return {
        name: '', description: '', amenities: '', cost: '', max_guests: '',
        phone_number: '', email: '', operating_hours_start: '', operating_hours_end: '',
        check_in_time: '', check_out_time: '', street_address: '', city: '', state: '',
        zip_code: '', latitude: null, longitude: null, place_id: '', photos: [], availability: [],
    };
}

// Convert decimal dollars without floating-point rounding; keep the result safe for JSON.
export function costToCents(cost) {
    if (!/^\d{1,14}(?:\.\d{1,2})?$/.test(cost)) return null;
    const [dollars, fraction = ''] = cost.split('.');
    const cents = BigInt(dollars) * 100n + BigInt(fraction.padEnd(2, '0'));
    return cents <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(cents) : null;
}

export function validateListing(values) {
    const errors = {};
    const required = [
        'name', 'description', 'street_address', 'city', 'state', 'zip_code',
        'phone_number', 'cost', 'max_guests', 'check_in_time', 'check_out_time',
    ];

    for (const field of required) {
        if (!String(values[field] ?? '').trim()) errors[field] = 'This field is required.';
    }

    for (const [field, limit] of Object.entries(FIELD_LIMITS)) {
        const value = String(values[field] ?? '').trim();
        const length = ['description', 'amenities'].includes(field)
            ? new TextEncoder().encode(value).length
            : [...value].length;
        if (length > limit) {
            errors[field] = ['description', 'amenities'].includes(field)
                ? 'This text is too long. Please shorten it.'
                : `Use no more than ${limit} characters.`;
        }
    }

    if (values.cost && costToCents(values.cost.trim()) === null) {
        errors.cost = 'Enter a non-negative amount with up to two decimal places (maximum 90071992547409.91).';
    }
    if (values.max_guests && (!/^\d+$/.test(values.max_guests.trim()) ||
        Number(values.max_guests) < 1 || Number(values.max_guests) > 4294967295)) {
        errors.max_guests = 'Enter a whole number from 1 to 4,294,967,295.';
    }
    const phone = values.phone_number.trim();
    const digits = phone.replace(/\D/g, '');
    if (phone && (!/^\+?[\d\s().-]+$/.test(phone) || digits.length < 7 || digits.length > 15)) {
        errors.phone_number = 'Enter a phone number with 7–15 digits; spaces, +, (), dots, and dashes are allowed.';
    }
    if (values.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) {
        errors.email = 'Enter a valid email address.';
    }
    if (values.zip_code.trim() && !/^\d{5}(?:-\d{4})?$/.test(values.zip_code.trim())) {
        errors.zip_code = 'Enter a 5-digit ZIP code or ZIP+4 (for example, 95112-1234).';
    }

    const timeFields = ['check_in_time', 'check_out_time', 'operating_hours_start', 'operating_hours_end'];
    for (const field of timeFields) {
        if (values[field] && !/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(values[field])) {
            errors[field] = 'Enter a valid local time.';
        }
    }
    const start = values.operating_hours_start;
    const end = values.operating_hours_end;
    if (start && !end) errors.operating_hours_end = 'Enter the closing time, or leave both operating hours blank.';
    if (end && !start) errors.operating_hours_start = 'Enter the opening time, or leave both operating hours blank.';
    const sqlTime = (time) => time.length === 5 ? `${time}:00` : time;
    if (start && end && !errors.operating_hours_start && !errors.operating_hours_end && sqlTime(start) >= sqlTime(end)) {
        errors.operating_hours_end = 'Closing time must be later than opening time on the same day.';
    }

    for (const [field, limit] of [['latitude', 90], ['longitude', 180]]) {
        const value = values[field];
        if (value !== null && (typeof value !== 'number' || !Number.isFinite(value) || Math.abs(value) > limit)) {
            errors[field] = 'Choose the address again to update its map coordinates.';
        }
    }
    if ((values.latitude === null) !== (values.longitude === null)) {
        errors.latitude = 'Choose the address again to update its map coordinates.';
    }

    if (values.photos.length > PHOTO_LIMITS.count) errors.photos = 'Choose up to 10 photos.';
    for (const file of values.photos) {
        if (!PHOTO_LIMITS.types.includes(file.type)) {
            errors.photos = 'Photos must be JPEG, PNG, or WebP images.';
        } else if (file.size <= 0 || file.size > PHOTO_LIMITS.size) {
            errors.photos = 'Each photo must be non-empty and no larger than 5 MB.';
        } else if ([...file.name].length > 255) {
            errors.photos = 'Photo filenames must not exceed 255 characters.';
        }
    }

    return {...errors, ...validateAvailability(values.availability === undefined ? [] : values.availability)};
}

// The server must derive host_id from authentication, never from a form input.
export function buildListingInput(values) {
    if (Object.keys(validateListing(values)).length) throw new Error('Listing details are invalid.');

    const listing = Object.fromEntries(Object.keys(FIELD_LIMITS).map((field) => [field, values[field].trim()]));
    for (const field of ['amenities', 'email', 'place_id']) listing[field] ||= null;
    for (const field of ['latitude', 'longitude']) {
        listing[field] = values[field] === null ? null : Number(values[field].toFixed(6));
    }
    for (const field of ['check_in_time', 'check_out_time', 'operating_hours_start', 'operating_hours_end']) {
        listing[field] = values[field] ? (values[field].length === 5 ? `${values[field]}:00` : values[field]) : null;
    }
    listing.cost_cents = costToCents(values.cost.trim());
    listing.max_guests = Number(values.max_guests);

    return {
        listing,
        availability: toAvailabilityInput(values.availability ?? []),
        photos: values.photos.map((file, index) => ({
            file,
            original_filename: file.name,
            mime_type: file.type,
            display_order: index + 1,
        })),
    };
}
