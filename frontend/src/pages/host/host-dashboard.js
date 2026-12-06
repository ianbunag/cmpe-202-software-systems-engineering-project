export const PERIOD_OPTIONS = [30, 60, 90];

export function dashboardPaths(days = 30, zip = '') {
    if (!PERIOD_OPTIONS.includes(days) || (zip !== '' && !/^\d{5}$/.test(zip))) return null;
    const query = new URLSearchParams({days: String(days)});
    if (zip) query.set('zip_code', zip);
    return [`/host/analytics?${query}`, `/host/bookings?${query}`];
}

export function listingStatusLabel(status, role) {
    if (status === 'removed') {
        if (role === 'admin') return 'Removed by admin';
        if (role === 'host') return 'Removed by you';
        return 'Removed — source unknown';
    }
    return status === 'pending' ? 'Pending admin approval' : 'Approved';
}

export function filterOwnedListings(listings, {status = 'all', query = ''} = {}) {
    const needle = query.trim().toLowerCase();
    return listings.filter((listing) => (status === 'all' || listing.status === status)
        && [listing.name, listing.street_address, listing.city, listing.state, listing.zip_code]
            .some((field) => String(field ?? '').toLowerCase().includes(needle)));
}

// Prices stay exact even when the database returns BIGINT cents as strings.
export function formatMoney(cents) {
    const value = BigInt(cents);
    return `$${(value / 100n).toLocaleString('en-US')}.${String(value % 100n).padStart(2, '0')}`;
}

export async function fetchHostData(paths, request, signal) {
    const responses = await Promise.all(paths.map(async (path) => {
        const response = await request(path, {signal});
        if ([401, 403].includes(response.status)) return {forbidden: true};
        const body = await response.json().catch(() => null);
        if (!response.ok || !body?.success) throw new Error(body?.message || 'Host data could not be loaded. Please try again.');
        return body;
    }));
    if (responses.some((body) => body.forbidden)) return {forbidden: true};
    return {data: responses};
}
