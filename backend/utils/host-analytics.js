import {dayNumber, formatDay, getWindows, listingStatus, measureBooking, PERIOD_OPTIONS} from './admin-analytics.js';

export function parseHostAnalyticsQuery(query = {}) {
    if (Object.keys(query).some((key) => !['days', 'zip_code'].includes(key))) {
        return {error: 'Only days and zip_code filters are supported.'};
    }
    const {days = '30', zip_code: zip = ''} = query;
    if (typeof days !== 'string' || !PERIOD_OPTIONS.map(String).includes(days)) {
        return {error: 'days must be 30, 60, or 90.'};
    }
    if (typeof zip !== 'string' || (zip !== '' && !/^\d{5}$/.test(zip))) {
        return {error: 'zip_code must be a 5-digit ZIP code.'};
    }
    return {value: {days: Number(days), zipCode: zip || null}};
}

export function currentOrUpcoming(booking, today, days) {
    if (booking.canceled_on || booking.check_out_date <= today) return null;
    if (booking.check_in_date <= today) return 'current';
    return booking.check_in_date < formatDay(dayNumber(today) + days) ? 'upcoming' : null;
}

export function buildHostAnalytics({today, days, zipCode = null, listings, bookings}) {
    const makeTotals = () => ({
        listing_counts: {total: 0, approved: 0, pending: 0, removed: 0},
        nights: {occupied: 0, reserved: 0},
        booking_counts: {current: 0, upcoming: 0},
    });
    const totals = makeTotals();
    const zips = new Map();
    const owned = new Map();
    for (const listing of listings) {
        const zip = listing.zip_code.slice(0, 5);
        if (zipCode && zip !== zipCode) continue;
        if (!zips.has(zip)) zips.set(zip, {zip_code: zip, ...makeTotals()});
        const group = zips.get(zip);
        owned.set(String(listing.listing_id), group);
        for (const target of [totals, group]) {
            target.listing_counts.total += 1;
            target.listing_counts[listingStatus(listing)] += 1;
        }
    }
    for (const booking of bookings) {
        const group = owned.get(String(booking.listing_id));
        if (!group) continue;
        // Removal does not cancel existing reservations. Do not pass the admin
        // dashboard's listingRemoved flag, which deliberately suppresses them.
        const measured = measureBooking(booking, {today, days});
        const status = currentOrUpcoming(booking, today, days);
        for (const target of [totals, group]) {
            target.nights.occupied += measured.occupiedNights;
            target.nights.reserved += measured.reservedNights;
            if (status) target.booking_counts[status] += 1;
        }
    }
    const windows = getWindows(today, days);
    return {
        period_days: days, as_of: today, zip_code: zipCode,
        windows: Object.fromEntries(Object.entries(windows).map(([key, value]) => [key, {
            start: formatDay(value.start), end: formatDay(value.end),
        }])),
        ...totals,
        zip_codes: [...zips.values()].sort((a, b) => a.zip_code.localeCompare(b.zip_code)),
    };
}
