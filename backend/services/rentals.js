import {formatDate, parseDate} from '../utils/rental-search-input.js';

export const MAX_RESULTS = 50;
// Extra candidates are fetched so filtering out unavailable listings still fills a page.
const MAX_CANDIDATES = 200;
const DAY_MS = 24 * 60 * 60 * 1000;
const COST_RATING_BANDS = [10000, 20000, 35000];
const MAX_REVIEWS = 50;

export const LISTING_COLUMNS = [
    'listing_id', 'name', 'description', 'amenities',
    'street_address', 'city', 'state', 'zip_code', 'latitude', 'longitude',
    'phone_number', 'email', 'check_in_time', 'check_out_time',
    'operating_hours_start', 'operating_hours_end', 'cost_cents', 'max_guests',
];

export async function searchRentals(database, search) {
    const listings = await visibleListings(database)
        .where('max_guests', '>=', search.guests)
        .modify((query) => {
            if (search.city) query.where('city', search.city);
            if (search.state) query.where('state', search.state);
            if (search.zipCode?.length === 5) {
                query.where((zip) => zip.where('zip_code', search.zipCode).orWhere('zip_code', 'like', `${search.zipCode}-%`));
            } else if (search.zipCode) {
                query.where('zip_code', search.zipCode);
            }
        })
        .orderBy([{column: 'cost_cents'}, {column: 'listing_id'}])
        .limit(MAX_CANDIDATES);
    if (!listings.length) return [];

    const listingIds = listings.map(({listing_id}) => listing_id);
    const stayDates = datesOfStay(search.checkInDate, search.nights);
    const [availability, conflicts, bookingCounts, photos, ratings] = await Promise.all([
        findSchedules(database, listingIds, stayDates),
        findBookingConflicts(database, listingIds, search),
        countBookings(database, listingIds),
        findPhotoIds(database, listingIds),
        summarizeReviews(database, listingIds),
    ]);

    const conflicted = new Set(conflicts.map(({listing_id}) => String(listing_id)));
    const counts = new Map(bookingCounts.map(({listing_id, count}) => [String(listing_id), Number(count)]));
    const ratingsById = new Map(ratings.map((row) => [String(row.listing_id), toRatingSummary(row)]));
    const rentals = listings.map((listing) => {
        const id = String(listing.listing_id);
        const schedule = availability.filter((row) => String(row.listing_id) === id);
        return toRental(listing, search, {
            ...resolveStayAvailability(listing, schedule, stayDates, search.checkInTime),
            hasBookingConflict: conflicted.has(id),
            timesBooked: counts.get(id) ?? 0,
            photoIds: photos.filter((photo) => String(photo.listing_id) === id).map(({photo_id}) => String(photo_id)),
            ...ratingsById.get(id),
        });
    });

    return rentals.filter((rental) => !search.availableOnly || rental.isAvailable).slice(0, MAX_RESULTS);
}

export async function findRental(database, listingId, stay) {
    const listing = await visibleListings(database).where('listing_id', listingId).first();
    if (!listing) return null;

    const listingIds = [listing.listing_id];
    const [schedule, conflicts, bookingCounts, photos, reviewDetails] = await Promise.all([
        stay ? findSchedules(database, listingIds, datesOfStay(stay.checkInDate, stay.nights)) : [],
        stay ? findBookingConflicts(database, listingIds, stay) : [],
        countBookings(database, listingIds),
        findPhotoIds(database, listingIds),
        findReviewDetails(database, listing.listing_id),
    ]);

    return toRental(listing, stay, {
        ...resolveRentalStay(listing, schedule, stay, conflicts.length > 0),
        timesBooked: Number(bookingCounts[0]?.count ?? 0),
        photoIds: photos.map(({photo_id}) => String(photo_id)),
        ...reviewDetails,
    });
}

export async function findRentalPhoto(database, listingId, photoId) {
    return database('listing_photo as photo')
        .join('listing', 'listing.listing_id', 'photo.listing_id')
        .where({'photo.photo_id': photoId, 'photo.listing_id': listingId})
        .whereNotNull('listing.approved_on')
        .whereNull('listing.deleted_on')
        .first('photo.mime_type', 'photo.photo_data');
}

// A stay is available when every night has an open window and the check-in day allows the requested time.
export function resolveStayAvailability(listing, schedule, stayDates, checkInTime = null) {
    const nightlyWindows = stayDates.map((date) => resolveDayWindows(schedule, date));
    const checkInWindows = nightlyWindows[0] ?? [];
    const everyNightOpen = nightlyWindows.length > 0 && nightlyWindows.every((windows) => windows.length > 0);
    const timeAllowed = !checkInTime || (
        checkInWindows.some(({start, end}) => start <= checkInTime && checkInTime < end)
        && withinOperatingHours(listing, checkInTime)
    );

    return {availableTimes: checkInWindows, scheduleOpen: everyNightOpen && timeAllowed};
}

// Search filters capacity in SQL, but a directly opened listing has to check it here.
export function resolveRentalStay(listing, schedule, stay, hasBookingConflict) {
    if (!stay) return {availableTimes: [], scheduleOpen: false, hasBookingConflict: false};

    const {availableTimes, scheduleOpen} = resolveStayAvailability(
        listing, schedule, datesOfStay(stay.checkInDate, stay.nights), stay.checkInTime,
    );
    return {
        availableTimes: hasBookingConflict ? [] : availableTimes,
        scheduleOpen: scheduleOpen && stay.guests <= Number(listing.max_guests),
        hasBookingConflict,
    };
}

// Date overrides replace the weekly schedule for that date; blocked rows are removed from open windows.
export function resolveDayWindows(schedule, date) {
    const overrides = schedule.filter((row) => row.schedule_type === 'date_override' && row.availability_date === date);
    const weekday = new Date(parseDate(date)).getUTCDay();
    const rows = overrides.length
        ? overrides
        : schedule.filter((row) => row.schedule_type === 'weekly' && Number(row.day_of_week) === weekday);
    const toWindow = ({start_time, end_time}) => ({start: start_time, end: end_time});

    return subtractWindows(
        rows.filter((row) => Boolean(row.is_available)).map(toWindow),
        rows.filter((row) => !row.is_available).map(toWindow),
    );
}

export function subtractWindows(open, blocked) {
    return blocked.reduce((remaining, block) => remaining.flatMap((window) => {
        if (block.end <= window.start || block.start >= window.end) return [window];
        return [
            ...(block.start > window.start ? [{start: window.start, end: block.start}] : []),
            ...(block.end < window.end ? [{start: block.end, end: window.end}] : []),
        ];
    }), mergeWindows(open));
}

export function costRating(costCents) {
    return COST_RATING_BANDS.filter((band) => costCents >= band).length + 1;
}

export function datesOfStay(checkInDate, nights) {
    const start = parseDate(checkInDate);
    return Array.from({length: nights}, (_, night) => formatDate(start + night * DAY_MS));
}

export function visibleListings(database) {
    return database('listing')
        .select(LISTING_COLUMNS)
        .whereNotNull('approved_on')
        .whereNull('deleted_on');
}

export function findSchedules(database, listingIds, stayDates) {
    return database('listing_availability')
        .select(
            'listing_id', 'schedule_type', 'day_of_week', 'start_time', 'end_time', 'is_available',
            database.raw("DATE_FORMAT(availability_date, '%Y-%m-%d') AS availability_date"),
        )
        .whereIn('listing_id', listingIds)
        .where((schedule) => schedule
            .where('schedule_type', 'weekly')
            .orWhereBetween('availability_date', [stayDates[0], stayDates.at(-1)]));
}

export function findBookingConflicts(database, listingIds, {checkInDate, checkOutDate}) {
    return database('booking')
        .distinct('listing_id')
        .whereIn('listing_id', listingIds)
        .whereNull('canceled_on')
        .where('check_in_date', '<', checkOutDate)
        .where('check_out_date', '>', checkInDate);
}

function countBookings(database, listingIds) {
    return database('booking')
        .select('listing_id')
        .count({count: '*'})
        .whereIn('listing_id', listingIds)
        .whereNull('canceled_on')
        .groupBy('listing_id');
}

// Loads the rating summary and newest reviews shown on a rental details page.
export async function findReviewDetails(database, listingId) {
    const [ratings, reviews] = await Promise.all([
        summarizeReviews(database, [listingId]),
        findReviews(database, listingId),
    ]);
    return {...(ratings[0] && toRatingSummary(ratings[0])), reviews: reviews.map(toPublicReview)};
}

// The aggregate is computed on read so it can never drift from the stored reviews.
function summarizeReviews(database, listingIds) {
    return database('review')
        .select('listing_id')
        .avg({rating: 'rating'})
        .count({review_count: '*'})
        .whereIn('listing_id', listingIds)
        .groupBy('listing_id');
}

function findReviews(database, listingId) {
    return database('review')
        .join('app_user', 'app_user.user_id', 'review.user_id')
        .select('review.review_id', 'review.rating', 'review.comment', 'review.created_at', 'app_user.name as reviewer_name')
        .where('review.listing_id', listingId)
        .orderBy([{column: 'review.created_at', order: 'desc'}, {column: 'review.review_id', order: 'desc'}])
        .limit(MAX_REVIEWS);
}

export function toRatingSummary({rating, review_count}) {
    return {rating: Math.round(Number(rating) * 10) / 10, reviewCount: Number(review_count)};
}

// Only the reviewer's first name is public so guests' full names and emails stay private.
export function toPublicReview(row) {
    return {
        id: String(row.review_id),
        rating: Number(row.rating),
        comment: row.comment,
        reviewerName: String(row.reviewer_name ?? '').trim().split(/\s+/)[0] || 'Guest',
        createdAt: new Date(row.created_at).toISOString(),
    };
}

function findPhotoIds(database, listingIds) {
    return database('listing_photo')
        .select('photo_id', 'listing_id')
        .whereIn('listing_id', listingIds)
        .orderBy([{column: 'listing_id'}, {column: 'display_order'}, {column: 'photo_id'}]);
}

export function toRental(listing, search, {
    availableTimes, scheduleOpen, hasBookingConflict, timesBooked, photoIds, rating = null, reviewCount = 0, reviews = [],
}) {
    const id = String(listing.listing_id);
    const costCents = Number(listing.cost_cents);
    const hasOperatingHours = listing.operating_hours_start && listing.operating_hours_end;

    return {
        id,
        name: listing.name,
        description: listing.description,
        amenities: listing.amenities,
        address: {
            streetAddress: listing.street_address,
            city: listing.city,
            state: listing.state,
            zipCode: listing.zip_code,
            latitude: listing.latitude === null ? null : Number(listing.latitude),
            longitude: listing.longitude === null ? null : Number(listing.longitude),
        },
        contact: {phoneNumber: listing.phone_number, email: listing.email},
        operatingHours: hasOperatingHours ? {start: listing.operating_hours_start, end: listing.operating_hours_end} : null,
        checkInTime: listing.check_in_time,
        checkOutTime: listing.check_out_time,
        maxGuests: Number(listing.max_guests),
        costCents,
        totalCostCents: search ? costCents * search.nights : null,
        costRating: costRating(costCents),
        photos: photoIds.map((photoId) => ({id: photoId, url: `/customer/rentals/${id}/photos/${photoId}`})),
        availableTimes,
        isAvailable: scheduleOpen && !hasBookingConflict,
        timesBooked,
        rating,
        reviewCount,
        // Search results carry only the summary; the details page lists the reviews.
        reviews,
    };
}

function withinOperatingHours({operating_hours_start: start, operating_hours_end: end}, time) {
    return !start || !end || (start <= time && time < end);
}

function mergeWindows(windows) {
    return [...windows]
        .sort((a, b) => a.start.localeCompare(b.start))
        .reduce((merged, window) => {
            const last = merged.at(-1);
            if (last && window.start <= last.end) {
                return [...merged.slice(0, -1), {start: last.start, end: window.end > last.end ? window.end : last.end}];
            }
            return [...merged, window];
        }, []);
}
