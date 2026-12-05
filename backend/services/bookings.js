import {datesOfStay, findBookingConflicts, findSchedules, resolveRentalStay, visibleListings} from './rentals.js';

// Only these columns leave the database, so host and other customers' data never reach the response.
const BOOKING_COLUMNS = [
    'booking.booking_id', 'booking.listing_id', 'booking.number_of_guests', 'booking.cost_cents', 'booking.canceled_on',
    'listing.name as listing_name', 'listing.city as listing_city', 'listing.state as listing_state',
    'review.rating as review_rating', 'review.comment as review_comment', 'review.created_at as review_created_at',
];

export const CANCEL_OUTCOMES = Object.freeze({
    canceled: 'canceled',
    notFound: 'not_found',
    alreadyCanceled: 'already_canceled',
    notActive: 'not_active',
});

export const REVIEW_OUTCOMES = Object.freeze({
    reviewed: 'reviewed',
    notFound: 'not_found',
    alreadyReviewed: 'already_reviewed',
    notEligible: 'not_eligible',
});

export const BOOK_OUTCOMES = Object.freeze({
    booked: 'booked',
    notFound: 'not_found',
    tooManyGuests: 'too_many_guests',
    datesTaken: 'dates_taken',
    scheduleClosed: 'schedule_closed',
});

// Locking the listing row first serializes bookings per listing, so two requests cannot both pass the
// conflict check; the later one only reads after the earlier one commits.
export async function createBooking(database, userId, stay, today) {
    return database.transaction(async (transaction) => {
        const listing = await visibleListings(transaction).where('listing_id', stay.listingId).forUpdate().first();
        if (!listing) return {outcome: BOOK_OUTCOMES.notFound};
        if (stay.guests > Number(listing.max_guests)) return {outcome: BOOK_OUTCOMES.tooManyGuests};

        const listingIds = [listing.listing_id];
        const conflicts = await findBookingConflicts(transaction, listingIds, stay);
        if (conflicts.length) return {outcome: BOOK_OUTCOMES.datesTaken};
        const schedule = await findSchedules(transaction, listingIds, datesOfStay(stay.checkInDate, stay.nights));
        if (!resolveRentalStay(listing, schedule, stay, false).scheduleOpen) return {outcome: BOOK_OUTCOMES.scheduleClosed};

        const [bookingId] = await transaction('booking').insert({
            listing_id: listing.listing_id,
            user_id: userId,
            check_in_date: stay.checkInDate,
            check_out_date: stay.checkOutDate,
            number_of_guests: stay.guests,
            cost_cents: Number(listing.cost_cents) * stay.nights,
        });
        const row = await bookingQuery(transaction).where({'booking.booking_id': bookingId, 'booking.user_id': userId}).first();
        return {outcome: BOOK_OUTCOMES.booked, booking: toBooking(row, today)};
    });
}

export async function listBookings(database, userId, today) {
    const rows = await bookingQuery(database)
        .where('booking.user_id', userId)
        .orderBy([{column: 'booking.check_in_date'}, {column: 'booking.booking_id'}]);
    return rows.map((row) => toBooking(row, today));
}

// The row is locked so two cancel requests cannot both pass the active check.
export async function cancelBooking(database, userId, bookingId, today) {
    return database.transaction(async (transaction) => {
        const ownBooking = {'booking.booking_id': bookingId, 'booking.user_id': userId};
        const locked = await transaction('booking')
            .where({booking_id: bookingId, user_id: userId})
            .forUpdate()
            .first('booking_id');
        if (!locked) return {outcome: CANCEL_OUTCOMES.notFound};

        const current = toBooking(await bookingQuery(transaction).where(ownBooking).first(), today);
        if (current.status === 'canceled') return {outcome: CANCEL_OUTCOMES.alreadyCanceled, booking: current};
        if (!current.canCancel) return {outcome: CANCEL_OUTCOMES.notActive, booking: current};

        await transaction('booking')
            .where({booking_id: bookingId, user_id: userId})
            .whereNull('canceled_on')
            .update({canceled_on: transaction.fn.now()});
        const updated = await bookingQuery(transaction).where(ownBooking).first();
        return {outcome: CANCEL_OUTCOMES.canceled, booking: toBooking(updated, today)};
    });
}

// The booking row is locked so two submissions for one stay cannot both pass the duplicate check.
export async function reviewBooking(database, userId, bookingId, review, today) {
    return database.transaction(async (transaction) => {
        const ownBooking = {'booking.booking_id': bookingId, 'booking.user_id': userId};
        const locked = await transaction('booking')
            .where({booking_id: bookingId, user_id: userId})
            .forUpdate()
            .first('booking_id', 'listing_id');
        if (!locked) return {outcome: REVIEW_OUTCOMES.notFound};

        const current = toBooking(await bookingQuery(transaction).where(ownBooking).first(), today);
        if (current.review) return {outcome: REVIEW_OUTCOMES.alreadyReviewed, booking: current};
        if (!current.canReview) return {outcome: REVIEW_OUTCOMES.notEligible, booking: current};

        await transaction('review').insert({
            booking_id: locked.booking_id,
            listing_id: locked.listing_id,
            user_id: userId,
            rating: review.rating,
            comment: review.comment,
        });
        const updated = await bookingQuery(transaction).where(ownBooking).first();
        return {outcome: REVIEW_OUTCOMES.reviewed, booking: toBooking(updated, today)};
    });
}

// Dates are compared as YYYY-MM-DD strings; "today" is the server's UTC date, like rental search.
export function bookingStatus({checkInDate, checkOutDate, canceledOn}, today) {
    if (canceledOn) return 'canceled';
    if (checkInDate > today) return 'upcoming';
    if (checkOutDate > today) return 'in_progress';
    return 'past';
}

export function toBooking(row, today) {
    const dates = {
        checkInDate: row.check_in_date,
        checkOutDate: row.check_out_date,
        canceledOn: row.canceled_on ? new Date(row.canceled_on).toISOString() : null,
    };
    const status = bookingStatus(dates, today);
    // Removed or unapproved listings have no public details page to link to or show reviews on.
    const isListed = Boolean(Number(row.listing_visible));
    const review = toReview(row);

    return {
        id: String(row.booking_id),
        listing: {
            id: String(row.listing_id),
            name: row.listing_name,
            city: row.listing_city,
            state: row.listing_state,
            isListed,
        },
        ...dates,
        guests: Number(row.number_of_guests),
        totalCostCents: Number(row.cost_cents),
        status,
        canCancel: status === 'upcoming',
        review,
        canReview: status === 'past' && isListed && !review,
    };
}

function toReview(row) {
    if (row.review_rating === null || row.review_rating === undefined) return null;
    return {
        rating: Number(row.review_rating),
        comment: row.review_comment,
        createdAt: new Date(row.review_created_at).toISOString(),
    };
}

function bookingQuery(database) {
    return database('booking')
        .join('listing', 'listing.listing_id', 'booking.listing_id')
        .leftJoin('review', 'review.booking_id', 'booking.booking_id')
        .select(
            ...BOOKING_COLUMNS,
            database.raw("DATE_FORMAT(booking.check_in_date, '%Y-%m-%d') AS check_in_date"),
            database.raw("DATE_FORMAT(booking.check_out_date, '%Y-%m-%d') AS check_out_date"),
            database.raw('(listing.approved_on IS NOT NULL AND listing.deleted_on IS NULL) AS listing_visible'),
        );
}
