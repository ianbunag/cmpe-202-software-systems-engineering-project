import {formatStayDate, formatWindow} from '../rentals/rental-search.js';

export function listingDetailsPath(id) {
    return /^[1-9]\d{0,19}$/.test(id) && BigInt(id) <= 18446744073709551615n
        ? `/host/listings/${id}` : null;
}

export async function fetchListingDetails(id, request) {
    const path = listingDetailsPath(id);
    if (!path) return {notFound: true};
    try {
        const response = await request(path);
        if ([401, 403].includes(response.status)) return {forbidden: true};
        if (response.status === 404) return {notFound: true};
        const body = await response.json().catch(() => null);
        if (!response.ok || !body?.success || !body.listing) {
            return {error: body?.message || 'This listing could not be loaded. Please try again.'};
        }
        return {listing: body.listing};
    } catch {
        return {error: 'This listing could not be loaded. Check your connection and try again.'};
    }
}

export async function loginAsGuest(logout, navigate) {
    await logout();
    navigate('/login', {replace: true});
}

export async function deleteListing(id, request, navigate) {
    let deleted = false;
    try {
        const path = listingDetailsPath(id);
        if (path) deleted = (await request(path, {method: 'DELETE'})).status === 204;
    } catch {
        // A failed request must never appear to have deleted the listing.
    }
    navigate(deleted ? '/listings' : '/listings/error', {replace: true});
    return deleted;
}

export function formatScheduleRow(row) {
    const target = row.schedule_type === 'weekly'
        ? ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][row.day_of_week]
        : formatStayDate(row.availability_date);
    return `${target}: ${formatWindow({start: row.start_time, end: row.end_time})}${row.is_available ? '' : ' (blocked)'}`;
}
