import {createListingValues, FIELD_LIMITS, PHOTO_LIMITS} from './listing-form.js';
import {listingDetailsPath} from './listing-details.js';
import {availabilityToFormValues} from './listing-availability.js';

export function listingToFormValues(listing, photos = [], availability = []) {
    const values = createListingValues();
    for (const name of Object.keys(FIELD_LIMITS)) values[name] = listing[name] ?? '';
    const cents = BigInt(listing.cost_cents);
    values.cost = `${cents / 100n}.${String(cents % 100n).padStart(2, '0')}`;
    values.max_guests = String(listing.max_guests);
    for (const name of ['latitude', 'longitude']) values[name] = listing[name] == null ? null : Number(listing[name]);
    for (const name of ['check_in_time', 'check_out_time', 'operating_hours_start', 'operating_hours_end']) {
        const time = listing[name] || '';
        values[name] = time.endsWith(':00') ? time.slice(0, 5) : time;
    }
    return {...values, photos, availability: availabilityToFormValues(availability)};
}

async function checkedResponse(response) {
    if (response.ok) return response;
    const body = await response.json().catch(() => null);
    throw Object.assign(new Error(body?.message || 'The listing could not be loaded. Please try again.'), {status: response.status, code: body?.code});
}

export async function loadListingForEdit(id, request) {
    const path = listingDetailsPath(id);
    if (!path) throw Object.assign(new Error('Listing not found.'), {status: 404});
    const response = await checkedResponse(await request(`${path}/edit`));
    const body = await response.json();
    if (!body.success || !body.listing || !Array.isArray(body.photos)) throw new Error('The listing could not be loaded.');
    if (!Array.isArray(body.availability)) throw new Error('The availability schedule could not be loaded. Reload before editing so existing booking windows are preserved.');
    if (body.photos.length > PHOTO_LIMITS.count) throw new Error('This listing has too many photos to edit.');
    // Load every stored image before enabling saves. Failed image loading must
    // never silently turn a save into deletion of photos that were not loaded.
    const photos = await Promise.all(body.photos.map(async (photo) => {
        if (!new RegExp(`^${path}/photos/[1-9]\\d{0,19}$`).test(photo.url)) throw new Error('Invalid listing photo URL.');
        const image = await checkedResponse(await request(photo.url));
        const blob = await image.blob();
        const name = photo.original_filename || `photo-${photo.photo_id}.${photo.mime_type === 'image/jpeg' ? 'jpg' : photo.mime_type === 'image/webp' ? 'webp' : 'png'}`;
        return new File([blob], name, {type: photo.mime_type});
    }));
    return listingToFormValues(body.listing, photos, body.availability);
}
