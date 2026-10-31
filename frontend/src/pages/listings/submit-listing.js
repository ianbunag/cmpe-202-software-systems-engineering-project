import {buildListingInput} from './listing-form.js';

export async function submitListing(values, request) {
    const {listing, photos} = buildListingInput(values);
    const body = new FormData();
    body.append('listing', JSON.stringify(listing));
    for (const {file} of photos) body.append('photos', file, file.name);

    // Let the browser supply the multipart boundary and apiFetch attach the ID token.
    const response = await request('/host/listings', {method: 'POST', body});
    const result = await response.json().catch(() => null);
    if (!response.ok || !result?.success) {
        const error = new Error(result?.message || 'The listing could not be saved. Please try again.');
        error.fieldErrors = Object.fromEntries(Object.entries(result?.errors || {}).map(([field, message]) => [
            field === 'cost_cents' ? 'cost' : field, message,
        ]));
        throw error;
    }
    const listingId = String(result.listingId ?? '');
    if (!/^[1-9]\d{0,19}$/.test(listingId) || BigInt(listingId) > 18446744073709551615n) {
        throw new Error('The server did not return a valid listing ID. Check your listings before trying again.');
    }
    return listingId;
}
