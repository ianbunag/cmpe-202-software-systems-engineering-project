import {formatCents, formatTime} from '../rentals/rental-search.js';

export const APPROVALS_PATH = '/admin/approvals';
export const LOAD_ERROR = 'The review queue could not be loaded. Check your connection and try again.';
export const ACTION_ERROR = 'The listing could not be updated. Please try again.';

// Everything the page says or sends for each review decision lives here.
export const DECISIONS = {
    approve: {label: 'Approve', progress: 'Approving…', success: (name) => `Approved “${name}”. It is now visible to customers.`},
    reject: {label: 'Reject', progress: 'Rejecting…', success: (name) => `Rejected “${name}”. It was removed from the queue.`},
};

export function reviewPath(listingId, decision) {
    if (!Object.hasOwn(DECISIONS, decision)) throw new RangeError(`Unknown review decision: ${decision}`);
    return `${APPROVALS_PATH}/${encodeURIComponent(listingId)}/${decision}`;
}

export function photoList(listing) {
    return listing.photo_ids.map((photoId) => ({
        id: photoId,
        url: `/admin/listings/${encodeURIComponent(listing.listing_id)}/photos/${encodeURIComponent(photoId)}`,
    }));
}

export function formatAddress({street_address: street, city, state, zip_code: zip}) {
    return `${street}, ${city}, ${state} ${zip}`;
}

export function formatContact({phone_number: phone, email}) {
    return email ? `${phone} · ${email}` : phone;
}

export function formatHours(listing) {
    const hours = `Check-in ${formatTime(listing.check_in_time)} · Check-out ${formatTime(listing.check_out_time)}`;
    const {operating_hours_start: start, operating_hours_end: end} = listing;
    return start && end ? `${hours} · Host available ${formatTime(start)} – ${formatTime(end)}` : hours;
}

export function formatGuests(maxGuests) {
    return `Up to ${maxGuests} ${maxGuests === 1 ? 'guest' : 'guests'}`;
}

export function formatNightlyCost(costCents) {
    return `${formatCents(costCents)} / night`;
}

// The timestamp arrives as an ISO string; a null or unparseable value reads as "Unknown".
export function formatSubmitted(isoString, timeZone) {
    const date = isoString ? new Date(isoString) : null;
    if (!date || Number.isNaN(date.getTime())) return 'Unknown';
    return date.toLocaleDateString('en-US', {year: 'numeric', month: 'short', day: 'numeric', ...(timeZone && {timeZone})});
}

export function queueSummary(count) {
    if (count === 0) return 'No listings are waiting for review.';
    return `${count} ${count === 1 ? 'listing' : 'listings'} waiting for review, oldest first.`;
}

/**
 * Turns a review response into what the page should do.
 * A 404 or 409 means the listing is already gone from the queue (someone else reviewed
 * or removed it), so the page drops it and explains, instead of leaving a dead row.
 */
export function interpretReviewResponse({status, ok}, body, {name, decision}) {
    if (ok && body?.success) return {removeFromQueue: true, severity: 'success', message: DECISIONS[decision].success(name)};
    if (status === 404 || status === 409) {
        return {removeFromQueue: true, severity: 'info', message: `“${name}” is no longer waiting for review, so it was removed from the list.`};
    }
    return {removeFromQueue: false, severity: 'error', message: body?.message || ACTION_ERROR};
}