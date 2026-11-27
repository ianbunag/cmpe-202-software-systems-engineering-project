import {formatCents, formatTime} from '../rentals/rental-search.js';

export const MANAGEMENT_PATH = '/admin/listings';
export const LOAD_ERROR = 'Listings could not be loaded. Check your connection and try again.';
export const REMOVE_ERROR = 'The listing could not be removed. Please try again.';

export const STATUS_META = {
    approved: {label: 'Approved', color: 'success'},
    pending: {label: 'Pending', color: 'warning'},
    removed: {label: 'Removed', color: 'default'},
};

export const STATUS_FILTERS = [
    {key: 'all', label: 'All'},
    {key: 'approved', label: 'Approved'},
    {key: 'pending', label: 'Pending'},
    {key: 'removed', label: 'Removed'},
];

export function removeListingPath(listingId) {
    return `${MANAGEMENT_PATH}/${encodeURIComponent(listingId)}`;
}

export function photoList(listing) {
    return (listing.photo_ids || []).map((photoId) => ({
        id: photoId,
        url: `/admin/listings/${encodeURIComponent(listing.listing_id)}/photos/${encodeURIComponent(photoId)}`,
    }));
}

export function listingStatus(listing) {
    if (listing.status === 'removed' || listing.deleted_on) return 'removed';
    if (listing.status === 'approved' || listing.approved_on) return 'approved';
    return 'pending';
}

export function formatAddress({street_address: street, city, state, zip_code: zip}) {
    return `${street}, ${city}, ${state} ${zip}`;
}

export function formatContact({phone_number: phone, email}) {
    return email ? `${phone} · ${email}` : phone;
}

export function formatHost(host) {
    if (!host) return 'Unknown host';
    if (host.name && host.email) return `${host.name} (${host.email})`;
    return host.name || host.email || 'Unknown host';
}

export function formatStayHours(listing) {
    return `In ${formatTime(listing.check_in_time)} · Out ${formatTime(listing.check_out_time)}`;
}

export function formatHours(listing) {
    const base = `Check-in ${formatTime(listing.check_in_time)} · Check-out ${formatTime(listing.check_out_time)}`;
    const {operating_hours_start: start, operating_hours_end: end} = listing;
    return start && end ? `${base} · Host ${formatTime(start)} – ${formatTime(end)}` : base;
}

export function formatNightlyCost(costCents) {
    return `${formatCents(costCents)} / night`;
}

export function formatGuests(maxGuests) {
    return `${maxGuests} ${maxGuests === 1 ? 'guest' : 'guests'}`;
}

export function formatTimestamp(isoString, timeZone) {
    const date = isoString ? new Date(isoString) : null;
    if (!date || Number.isNaN(date.getTime())) return '—';
    return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        ...(timeZone && {timeZone}),
    });
}

export function countByStatus(listings) {
    const counts = {all: listings.length, approved: 0, pending: 0, removed: 0};
    for (const listing of listings) {
        counts[listingStatus(listing)] += 1;
    }
    return counts;
}

export function filterListings(listings, {status = 'all', query = ''} = {}) {
    const needle = query.trim().toLowerCase();
    return listings.filter((listing) => {
        if (status !== 'all' && listingStatus(listing) !== status) return false;
        if (!needle) return true;
        const fields = [
            listing.name,
            listing.street_address,
            listing.city,
            listing.state,
            listing.zip_code,
            listing.host?.name,
            listing.host?.email,
        ];
        return fields.some((value) => String(value ?? '').toLowerCase().includes(needle));
    });
}

export function managementSummary(listings) {
    if (!listings.length) return 'No listings found on the platform.';
    const counts = countByStatus(listings);
    return `${listings.length} ${listings.length === 1 ? 'listing' : 'listings'} total · ${counts.approved} approved · ${counts.pending} pending · ${counts.removed} removed`;
}

/**
 * Turns a DELETE /admin/listings/:id response into UI state updates.
 * A 409 means another admin already removed it, so we mark it removed locally.
 * A 404 means the listing no longer exists, so we drop it from the list.
 */
export function interpretRemoveResponse({status, ok}, body, name) {
    if (ok && body?.success) {
        return {
            action: 'mark-removed',
            severity: 'success',
            message: `“${name}” has been removed and is no longer visible to customers.`,
        };
    }
    if (status === 409) {
        return {
            action: 'mark-removed',
            severity: 'info',
            message: `“${name}” was already removed.`,
        };
    }
    if (status === 404) {
        return {
            action: 'drop',
            severity: 'info',
            message: `“${name}” could not be found and was removed from the list.`,
        };
    }
    return {
        action: 'none',
        severity: 'error',
        message: body?.message || REMOVE_ERROR,
    };
}
