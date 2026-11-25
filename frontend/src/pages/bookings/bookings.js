import {isListingId} from '../rentals/rental-search.js';

export const BOOKINGS_PATH = '/customer/bookings';
export const CANCEL_REQUEST_BODY = JSON.stringify({canceled: true});

const DAY_MS = 24 * 60 * 60 * 1000;
const STATUS_LABELS = {upcoming: 'Upcoming', in_progress: 'In progress', past: 'Completed', canceled: 'Canceled'};

// Booking IDs share the listing ID format, so the same check keeps bad IDs out of API paths.
export function bookingRequestPath(id) {
    return isListingId(id) ? `${BOOKINGS_PATH}/${encodeURIComponent(id)}` : null;
}

export function rentalPath(listing) {
    return listing.isListed && isListingId(listing.id) ? `/rentals/${encodeURIComponent(listing.id)}` : null;
}

// The server decides each status; this only arranges them into the page's sections.
export function groupBookings(bookings) {
    const byCheckIn = (direction) => (a, b) => direction * (a.checkInDate.localeCompare(b.checkInDate) || Number(a.id) - Number(b.id));
    const inGroup = (statuses) => bookings.filter((booking) => statuses.includes(booking.status));

    return {
        upcoming: inGroup(['upcoming', 'in_progress']).toSorted(byCheckIn(1)),
        past: inGroup(['past']).toSorted(byCheckIn(-1)),
        canceled: inGroup(['canceled']).toSorted(byCheckIn(-1)),
    };
}

export function statusLabel(status) {
    return STATUS_LABELS[status] ?? 'Unknown';
}

export function nightsBetween(checkInDate, checkOutDate) {
    return Math.round((Date.parse(`${checkOutDate}T00:00:00Z`) - Date.parse(`${checkInDate}T00:00:00Z`)) / DAY_MS);
}

export function pluralize(count, word) {
    return `${count} ${count === 1 ? word : `${word}s`}`;
}

export function cancelFailureMessage(status, body) {
    if (status === 404) return 'This booking could not be found. Refresh the page and try again.';
    if (status === 409 && body?.message) return body.message;
    return 'The booking could not be canceled. Please try again.';
}

// Only the trip goes to the server; it derives the price and check-out date itself.
export function toBookingRequest(rentalId, stay) {
    return {
        listingId: String(rentalId),
        checkInDate: stay.checkInDate,
        ...(stay.checkInTime ? {checkInTime: stay.checkInTime.slice(0, 5)} : {}),
        nights: stay.nights,
        guests: stay.guests,
    };
}

export function bookFailureMessage(status, body) {
    if (status === 404) return 'This rental is no longer available.';
    if (status === 409 && body?.message) return body.message;
    if (status === 400) {
        const fieldError = Object.values(body?.errors ?? {})[0];
        return fieldError || body?.message || 'Please check your trip details and try again.';
    }
    return 'The booking could not be created. Please try again.';
}
