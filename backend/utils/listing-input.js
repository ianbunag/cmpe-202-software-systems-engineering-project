import {validateAvailability} from './listing-availability.js';

export const PHOTO_LIMITS = {count: 10, size: 5 * 1024 * 1024};

const TEXT_FIELDS = {
    name: [200, true], description: [65535, true], amenities: [65535, false],
    street_address: [250, true], city: [100, true], state: [100, true],
    zip_code: [20, true], phone_number: [30, true], email: [255, false], place_id: [255, false],
};

function imageType(buffer) {
    if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) return 'image/png';
    if (buffer.length >= 4 && buffer.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex'))) return 'image/jpeg';
    if (buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
    return null;
}

export function validateListingInput(serialized, files = []) {
    let input;
    try {
        if (typeof serialized !== 'string') throw new Error('Missing listing');
        input = JSON.parse(serialized);
        if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Invalid listing');
    } catch {
        return {errors: {_form: 'Provide listing details as a JSON object in the listing field.'}};
    }

    const listing = {};
    const errors = {};
    for (const [field, [limit, required]] of Object.entries(TEXT_FIELDS)) {
        const raw = input[field];
        if (raw != null && typeof raw !== 'string') {
            errors[field] = 'Enter a text value.';
            continue;
        }
        const value = raw?.trim() || '';
        if (required && !value) errors[field] = 'This field is required.';
        const length = ['description', 'amenities'].includes(field) ? Buffer.byteLength(value, 'utf8') : [...value].length;
        if (length > limit) errors[field] = 'This value is too long.';
        listing[field] = value || null;
    }

    if (!Number.isSafeInteger(input.cost_cents) || input.cost_cents < 0) errors.cost_cents = 'Enter a non-negative cost in whole cents.';
    if (!Number.isInteger(input.max_guests) || input.max_guests < 1 || input.max_guests > 4294967295) errors.max_guests = 'Enter a positive whole guest count.';
    listing.cost_cents = input.cost_cents;
    listing.max_guests = input.max_guests;

    if (listing.phone_number && (!/^\+?[\d\s().-]+$/.test(listing.phone_number) || !/^\d{7,15}$/.test(listing.phone_number.replace(/\D/g, '')))) {
        errors.phone_number = 'Enter a phone number with 7–15 digits.';
    }
    if (listing.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(listing.email)) errors.email = 'Enter a valid email address.';
    if (listing.zip_code && !/^\d{5}(?:-\d{4})?$/.test(listing.zip_code)) errors.zip_code = 'Enter a 5-digit ZIP code or ZIP+4.';

    for (const field of ['check_in_time', 'check_out_time', 'operating_hours_start', 'operating_hours_end']) {
        const value = input[field];
        const required = ['check_in_time', 'check_out_time'].includes(field);
        if (value == null || value === '') {
            listing[field] = null;
            if (required) errors[field] = 'This field is required.';
        } else if (typeof value !== 'string' || !/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(value)) {
            errors[field] = 'Enter a valid local time.';
        } else {
            listing[field] = value.length === 5 ? `${value}:00` : value;
        }
    }
    const start = listing.operating_hours_start;
    const end = listing.operating_hours_end;
    if (start && !end && !errors.operating_hours_end) errors.operating_hours_end = 'Provide both operating hours.';
    if (end && !start && !errors.operating_hours_start) errors.operating_hours_start = 'Provide both operating hours.';
    if (start && end && start >= end) errors.operating_hours_end = 'Closing time must be later than opening time.';

    for (const [field, limit] of [['latitude', 90], ['longitude', 180]]) {
        const value = input[field] ?? null;
        if (value !== null && (typeof value !== 'number' || !Number.isFinite(value) || Math.abs(value) > limit)) {
            errors[field] = 'Provide valid map coordinates.';
        } else {
            listing[field] = value === null ? null : Number(value.toFixed(6));
        }
    }
    if ((listing.latitude === null) !== (listing.longitude === null)) errors.latitude = 'Provide latitude and longitude together.';

    if (files.length > PHOTO_LIMITS.count) errors.photos = 'Upload no more than 10 photos.';
    const photos = files.map((file, index) => {
        if (!Buffer.isBuffer(file.buffer) || !file.buffer.length || file.buffer.length > PHOTO_LIMITS.size) {
            errors.photos = 'Each photo must be non-empty and no larger than 5 MB.';
        } else if (!imageType(file.buffer) || imageType(file.buffer) !== file.mimetype) {
            errors.photos = 'Upload JPEG, PNG, or WebP files whose contents match their image type.';
        }
        if (typeof file.originalname !== 'string' || !file.originalname || [...file.originalname].length > 255) {
            errors.photos = 'Use photo filenames no longer than 255 characters.';
        }
        return {original_filename: file.originalname, mime_type: file.mimetype, photo_data: file.buffer, display_order: index + 1};
    });

    // Only the explicit column whitelist above reaches the database. Ownership,
    // approval, deletion state, and timestamps cannot be set by the client.
    const schedule = validateAvailability(input.availability);
    return {listing, photos, availability: schedule.availability, errors: {...errors, ...schedule.errors}};
}
