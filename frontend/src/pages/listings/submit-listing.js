import {buildListingInput} from './listing-form.js';
import {listingDetailsPath} from './listing-details.js';
import {availabilityErrorField} from './listing-availability.js';

export async function submitListing(values, request, {listingId = null} = {}) {
    const path = listingId === null ? '/host/listings' : listingDetailsPath(listingId);
    if (!path) throw new Error('Invalid listing ID.');
    const {listing, photos, availability} = buildListingInput(values);
    const body = new FormData();
    body.append('listing', JSON.stringify({...listing, availability}));
    for (const {file} of photos) body.append('photos', file, file.name);

    // Let the browser supply the multipart boundary and apiFetch attach the ID token.
    const response = await request(path, {method: listingId === null ? 'POST' : 'PUT', body});
    const result = await response.json().catch(() => null);
    if (!response.ok || !result?.success) {
        const error = new Error(result?.message || 'The listing could not be saved. Please try again.');
        error.status = response.status;
        error.code = result?.code;
        error.fieldErrors = Object.fromEntries(Object.entries(result?.errors || {}).map(([field, message]) => [
            field === 'cost_cents' ? 'cost' : availabilityErrorField(field, values.availability ?? []), message,
        ]));
        throw error;
    }
    const savedId = String(result.listingId ?? '');
    if (!listingDetailsPath(savedId)) {
        throw new Error('The server did not return a valid listing ID. Check your listings before trying again.');
    }
    return savedId;
}
