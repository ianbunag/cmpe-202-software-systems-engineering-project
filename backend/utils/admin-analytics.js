export const PERIOD_OPTIONS = [30, 60, 90];
export const DEFAULT_PERIOD = 30;

const MS_PER_DAY = 86_400_000;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

// Dates are handled as whole day numbers (days since 1970-01-01, UTC) so that
// the night-counting rules never depend on the server's time zone.
export function dayNumber(date) {
    const match = DATE_PATTERN.exec(date ?? '');
    if (!match) throw new RangeError(`Invalid date: ${date}`);

    const [year, month, day] = match.slice(1).map(Number);
    const parsed = new Date(Date.UTC(year, month - 1, day));
    if (parsed.getUTCFullYear() !== year || parsed.getUTCMonth() !== month - 1 || parsed.getUTCDate() !== day) {
        throw new RangeError(`Invalid date: ${date}`);
    }

    return parsed.getTime() / MS_PER_DAY;
}

export function formatDay(day) {
    return new Date(day * MS_PER_DAY).toISOString().slice(0, 10);
}

// A repeated query parameter (?days=30&days=60) arrives as an array and is rejected.
function readParam(query, name) {
    const value = query[name];
    if (value === undefined) return '';
    return typeof value === 'string' ? value.trim() : null;
}

export function parseAnalyticsQuery(query = {}) {
    const rawDays = readParam(query, 'days');
    if (rawDays === null || (rawDays !== '' && !PERIOD_OPTIONS.map(String).includes(rawDays))) {
        return {error: `days must be ${PERIOD_OPTIONS.slice(0, -1).join(', ')}, or ${PERIOD_OPTIONS.at(-1)}.`};
    }

    const rawZip = readParam(query, 'zip_code');
    if (rawZip === null || (rawZip !== '' && !/^\d{5}$/.test(rawZip))) {
        return {error: 'zip_code must be a 5-digit ZIP code.'};
    }

    const rawHost = readParam(query, 'host_id');
    if (rawHost === null || (rawHost !== '' && !(/^[1-9]\d*$/.test(rawHost) && Number.isSafeInteger(Number(rawHost))))) {
        return {error: 'host_id must be a positive whole number.'};
    }

    return {
        value: {
            days: rawDays === '' ? DEFAULT_PERIOD : Number(rawDays),
            zipCode: rawZip || null,
            hostId: rawHost === '' ? null : Number(rawHost),
        },
    };
}

// Inclusive date windows, as day numbers.
//   occupied: the `days` nights before today (a night becomes occupied the day after it starts)
//   reserved: the `days` nights starting today
export function getWindows(today, days) {
    const todayDay = dayNumber(today);
    return {
        occupied: {start: todayDay - days, end: todayDay - 1},
        reserved: {start: todayDay, end: todayDay + days - 1},
    };
}

// The date span that covers both windows; used to limit the booking query.
export function getDateRange(today, days) {
    const {occupied, reserved} = getWindows(today, days);
    return {from: formatDay(occupied.start), to: formatDay(reserved.end)};
}

// Number of days shared by two half-open ranges [startA, endA) and [startB, endB).
function overlap(startA, endA, startB, endB) {
    return Math.max(0, Math.min(endA, endB) - Math.max(startA, startB));
}

export function listingStatus({approved_on: approvedOn, deleted_on: deletedOn}) {
    if (deletedOn) return 'removed';
    return approvedOn ? 'approved' : 'pending';
}

/**
 * Measures one booking against the dashboard rules.
 *
 * A booking covers the nights from check_in_date up to, but not including,
 * check_out_date. The night dated D is occupied when D < today and reserved
 * when D >= today, so check-in day's night turns occupied the day after
 * check-in. A cancelled booking keeps only the nights before the cancellation
 * date; it never has reserved nights.
 */
export function measureBooking(booking, {today, days, listingRemoved = false}) {
    const todayDay = dayNumber(today);
    const checkIn = dayNumber(booking.check_in_date);
    const checkOut = dayNumber(booking.check_out_date);
    const canceledOn = booking.canceled_on ? dayNumber(booking.canceled_on) : null;
    const isCanceled = canceledOn !== null;

    const nightsEnd = isCanceled ? Math.min(checkOut, canceledOn) : checkOut;

    const occupiedNights = overlap(checkIn, nightsEnd, todayDay - days, todayDay);
    const reservedNights = isCanceled || listingRemoved
        ? 0
        : overlap(checkIn, checkOut, todayDay, todayDay + days);

    // A stay is a booking that reached its check-in date within the last `days`
    // days, today included, so guests arriving today count (and can cancel).
    const canceledBeforeArrival = isCanceled && canceledOn < checkIn;
    const isStay = checkIn >= todayDay - days + 1 && checkIn <= todayDay && !canceledBeforeArrival;
    const isStayCancellation = isStay && isCanceled && canceledOn < checkOut;

    return {occupiedNights, reservedNights, isStay, isStayCancellation};
}

function roundRate(rate) {
    return Math.round(rate * 10_000) / 10_000;
}

export function buildAnalytics({today, days, zipCode = null, hostId = null, listings, bookings, hosts}) {
    const windows = getWindows(today, days);
    const rows = new Map(listings.map((listing) => [String(listing.listing_id), {
        listing_id: listing.listing_id,
        name: listing.name,
        host_id: listing.host_id,
        host_name: listing.host_name,
        zip_code: listing.zip_code,
        status: listingStatus(listing),
        // updated_at changes on every approve, reject, delete, or edit, so it marks the last action.
        last_activity: listing.updated_at,
        occupied_nights: 0,
        reserved_nights: 0,
        stays: 0,
        stay_cancellations: 0,
    }]));

    for (const booking of bookings) {
        const row = rows.get(String(booking.listing_id));
        if (!row) continue;

        const measured = measureBooking(booking, {today, days, listingRemoved: row.status === 'removed'});
        row.occupied_nights += measured.occupiedNights;
        row.reserved_nights += measured.reservedNights;
        if (measured.isStay) row.stays += 1;
        if (measured.isStayCancellation) row.stay_cancellations += 1;
    }

    const listingRows = [...rows.values()].map((row) => ({
        ...row,
        cancellation_rate: row.stays ? roundRate(row.stay_cancellations / row.stays) : null,
    }));

    const countStatus = (status) => listingRows.filter((row) => row.status === status).length;
    const sum = (field) => listingRows.reduce((total, row) => total + row[field], 0);

    return {
        period_days: days,
        as_of: today,
        zip_code: zipCode,
        host_id: hostId,
        windows: {
            occupied: {start: formatDay(windows.occupied.start), end: formatDay(windows.occupied.end)},
            reserved: {start: formatDay(windows.reserved.start), end: formatDay(windows.reserved.end)},
        },
        listing_counts: {
            total: listingRows.length,
            pending: countStatus('pending'),
            approved: countStatus('approved'),
            removed: countStatus('removed'),
        },
        nights: {occupied: sum('occupied_nights'), reserved: sum('reserved_nights')},
        hosts,
        listings: listingRows,
    };
}
