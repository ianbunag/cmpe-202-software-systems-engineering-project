import {datesOfStay, resolveStayAvailability} from '../services/rentals.js';
import {
    DEMO_CUSTOMER_SCOPE_EMAILS,
    dateFromToday,
    findDemoListings,
    findUsersByEmail,
    timestampFromToday,
} from '../utils/demo-seed-helpers.js';

// Keeping a >=2 day buffer around offset 0 prevents UTC vs. MySQL CURDATE() boundary flips.
const BOOKING_SPECS = [
    // --- Past stays in the 30-day window (-28..-2) ---
    {listing: 'Sea Cliff Terrace Residence', customer: 'customer.bayjbnb@ianbunag.dev', targetStart: -16, nights: 3, guests: 4, direction: -1},
    {listing: 'Naglee Park Craftsman Suite', customer: 'lucas.reed@ianbunag.dev', targetStart: -22, nights: 3, guests: 2, direction: 1},
    {listing: 'Harmon Avenue Resort Penthouse', customer: 'sofia.alvarez@ianbunag.dev', targetStart: -12, nights: 4, guests: 6, direction: -1},
    {listing: 'Bungalow Heaven Garden House', customer: 'noah.kim@ianbunag.dev', targetStart: -25, nights: 3, guests: 3, direction: 1},
    {listing: 'Shoreline Park Executive Home', customer: 'claire.bennett@ianbunag.dev', targetStart: -11, nights: 3, guests: 2, direction: -1},
    {listing: 'Eleventh Street Sunlit Studio', customer: 'devon.patel@ianbunag.dev', targetStart: -8, nights: 2, guests: 1, direction: -1},
    {listing: 'Outer Richmond Surf Retreat', customer: 'customer.bayjbnb@ianbunag.dev', targetStart: -6, nights: 2, guests: 2, direction: -1},

    // --- Past stays in the 60-day window (-58..-32) ---
    {listing: 'Sea Cliff Terrace Residence', customer: 'sofia.alvarez@ianbunag.dev', targetStart: -45, nights: 4, guests: 4, direction: 1},
    {listing: 'Catalina Avenue Pasadena Estate', customer: 'lucas.reed@ianbunag.dev', targetStart: -52, nights: 5, guests: 8, direction: 1},
    {listing: 'Santa Clara University Manor', customer: 'noah.kim@ianbunag.dev', targetStart: -40, nights: 3, guests: 5, direction: 1},
    {listing: 'Golden Gate Parkside Flat', customer: 'claire.bennett@ianbunag.dev', targetStart: -37, nights: 2, guests: 3, direction: -1},
    {listing: 'William Street Garden Bungalow', customer: 'devon.patel@ianbunag.dev', targetStart: -49, nights: 3, guests: 2, direction: 1},

    // --- Past stays in the 90-day window (-86..-62) ---
    {listing: 'Naglee Park Craftsman Suite', customer: 'claire.bennett@ianbunag.dev', targetStart: -74, nights: 4, guests: 3, direction: 1},
    {listing: 'Harmon Avenue Resort Penthouse', customer: 'customer.bayjbnb@ianbunag.dev', targetStart: -68, nights: 4, guests: 4, direction: 1},
    {listing: 'Bungalow Heaven Garden House', customer: 'lucas.reed@ianbunag.dev', targetStart: -64, nights: 3, guests: 2, direction: 1},
    {listing: 'Cabrillo Avenue Adobe Villa', customer: 'sofia.alvarez@ianbunag.dev', targetStart: -35, nights: 3, guests: 4, direction: 1},

    // --- In-progress stays straddling today (-2..+3) ---
    {listing: 'Naglee Park Craftsman Suite', customer: 'customer.bayjbnb@ianbunag.dev', targetStart: -2, nights: 5, guests: 2, fixed: true},
    {listing: 'Outer Richmond Surf Retreat', customer: 'lucas.reed@ianbunag.dev', targetStart: -1, nights: 4, guests: 3, fixed: true},
    {listing: 'Athens Street Desert Oasis', customer: 'noah.kim@ianbunag.dev', targetStart: -2, nights: 4, guests: 4, fixed: true},

    // --- Upcoming stays in the 30-day window (+4..+26) ---
    {listing: 'Sea Cliff Terrace Residence', customer: 'noah.kim@ianbunag.dev', targetStart: 6, nights: 3, guests: 4, direction: 1},
    {listing: 'Santa Clara University Manor', customer: 'customer.bayjbnb@ianbunag.dev', targetStart: 10, nights: 4, guests: 4, direction: 1},
    {listing: 'Bungalow Heaven Garden House', customer: 'devon.patel@ianbunag.dev', targetStart: 16, nights: 3, guests: 2, direction: 1},
    {listing: 'South 12th Victorian Flat', customer: 'claire.bennett@ianbunag.dev', targetStart: 20, nights: 3, guests: 3, direction: 1},
    {listing: 'Ninth Street Arts Residence', customer: 'sofia.alvarez@ianbunag.dev', targetStart: 12, nights: 2, guests: 2, direction: 1},

    // --- Upcoming stays in the 60-day window (+33..+56) ---
    {listing: 'Catalina Avenue Pasadena Estate', customer: 'claire.bennett@ianbunag.dev', targetStart: 35, nights: 5, guests: 6, direction: 1},
    {listing: 'Shoreline Park Executive Home', customer: 'lucas.reed@ianbunag.dev', targetStart: 42, nights: 3, guests: 2, direction: 1},
    {listing: 'Mountain View Spring Cottage', customer: 'devon.patel@ianbunag.dev', targetStart: 48, nights: 3, guests: 2, direction: 1},
    {listing: 'SJSU Corridor Brick Townhome', customer: 'customer.bayjbnb@ianbunag.dev', targetStart: 52, nights: 4, guests: 5, direction: 1},

    // --- Upcoming stays in the 90-day window (+63..+84) ---
    {listing: 'Harmon Avenue Resort Penthouse', customer: 'lucas.reed@ianbunag.dev', targetStart: 64, nights: 4, guests: 6, direction: 1},
    {listing: 'Spartan Campus Modern Duplex', customer: 'sofia.alvarez@ianbunag.dev', targetStart: 70, nights: 5, guests: 6, direction: 1},
    {listing: 'Tenth Street Heritage Cottage', customer: 'noah.kim@ianbunag.dev', targetStart: 75, nights: 3, guests: 2, direction: 1},
    {listing: 'Cabrillo Avenue Adobe Villa', customer: 'devon.patel@ianbunag.dev', targetStart: 80, nights: 4, guests: 4, direction: 1},

    // --- Canceled stays: pre-arrival and mid-stay across 30/60/90-day windows ---
    {listing: 'Spartan Campus Modern Duplex', customer: 'customer.bayjbnb@ianbunag.dev', targetStart: 18, nights: 3, guests: 4, direction: 1, canceledOffset: -3},
    {listing: 'South 12th Victorian Flat', customer: 'lucas.reed@ianbunag.dev', targetStart: -21, nights: 4, guests: 2, direction: -1, canceledOffset: -25},
    {listing: 'Mountain View Spring Cottage', customer: 'claire.bennett@ianbunag.dev', targetStart: -18, nights: 5, guests: 2, direction: -1, canceledRelativeToStart: 2},
    {listing: 'SJSU Corridor Brick Townhome', customer: 'noah.kim@ianbunag.dev', targetStart: -46, nights: 5, guests: 4, direction: 1, canceledRelativeToStart: 2},
    {listing: 'Catalina Avenue Pasadena Estate', customer: 'sofia.alvarez@ianbunag.dev', targetStart: -75, nights: 5, guests: 5, direction: 1, canceledRelativeToStart: 2},

    // --- Bookings on an admin-removed listing (isListed: false in customer bookings) ---
    {listing: 'Downtown San Jose Courtyard Villa', customer: 'devon.patel@ianbunag.dev', targetStart: -25, nights: 3, guests: 3, fixed: true},
    {listing: 'Downtown San Jose Courtyard Villa', customer: 'customer.bayjbnb@ianbunag.dev', targetStart: 12, nights: 3, guests: 2, fixed: true},
];

function overlaps(rangeA, rangeB) {
    return rangeA.start < rangeB.end && rangeA.end > rangeB.start;
}

function findNonOverlappingSlot(listing, schedule, activeRanges, spec) {
    const maxSteps = spec.fixed ? 0 : 21;
    const direction = spec.direction ?? 1;
    for (let step = 0; step <= maxSteps; step += 1) {
        const startOffset = spec.targetStart + step * direction;
        const endOffset = startOffset + spec.nights;
        const candidate = {start: startOffset, end: endOffset};

        const hasConflict = activeRanges.some((existing) => overlaps(candidate, existing));
        if (hasConflict) continue;

        const stayDates = datesOfStay(dateFromToday(startOffset), spec.nights);
        const {scheduleOpen} = resolveStayAvailability(listing, schedule, stayDates, null);
        if (scheduleOpen) return startOffset;
    }

    throw new Error(`Could not find open non-overlapping dates for ${spec.listing} near offset ${spec.targetStart}`);
}

/**
 * @param {import('knex').Knex} knex
 * @returns {Promise<void>}
 */
export async function up(knex) {
    await knex.transaction(async (transaction) => {
        const listings = await findDemoListings(transaction);
        if (!listings.length) return;

        const listingByName = new Map(listings.map((row) => [row.name, row]));
        const listingIds = listings.map(({listing_id}) => listing_id);

        const customersByEmail = await findUsersByEmail(transaction, DEMO_CUSTOMER_SCOPE_EMAILS);
        for (const email of DEMO_CUSTOMER_SCOPE_EMAILS) {
            if (!customersByEmail.has(email)) {
                throw new Error(`Missing customer account for demo booking seed: ${email}`);
            }
        }

        const scheduleRows = await transaction('listing_availability')
            .select(
                'listing_id',
                'schedule_type',
                'day_of_week',
                'start_time',
                'end_time',
                'is_available',
                transaction.raw("DATE_FORMAT(availability_date, '%Y-%m-%d') AS availability_date"),
            )
            .whereIn('listing_id', listingIds);

        const schedulesByListing = new Map();
        for (const row of scheduleRows) {
            const key = String(row.listing_id);
            if (!schedulesByListing.has(key)) schedulesByListing.set(key, []);
            schedulesByListing.get(key).push(row);
        }

        await transaction('booking').whereIn('listing_id', listingIds).del();

        const activeRangesByListing = new Map();
        const bookings = [];

        for (const spec of BOOKING_SPECS) {
            const listing = listingByName.get(spec.listing);
            if (!listing) {
                throw new Error(`Missing demo listing for booking seed: ${spec.listing}`);
            }

            const key = String(listing.listing_id);
            if (!activeRangesByListing.has(key)) activeRangesByListing.set(key, []);
            const activeRanges = activeRangesByListing.get(key);
            const schedule = schedulesByListing.get(key) ?? [];

            const startOffset = findNonOverlappingSlot(listing, schedule, activeRanges, spec);
            const endOffset = startOffset + spec.nights;
            const isCanceled = spec.canceledOffset !== undefined || spec.canceledRelativeToStart !== undefined;

            if (!isCanceled) {
                activeRanges.push({start: startOffset, end: endOffset});
            }

            let canceledOn = null;
            if (spec.canceledOffset !== undefined) {
                canceledOn = timestampFromToday(spec.canceledOffset);
            } else if (spec.canceledRelativeToStart !== undefined) {
                canceledOn = timestampFromToday(startOffset + spec.canceledRelativeToStart);
            }

            bookings.push({
                listing_id: listing.listing_id,
                user_id: customersByEmail.get(spec.customer).user_id,
                check_in_date: dateFromToday(startOffset),
                check_out_date: dateFromToday(endOffset),
                number_of_guests: Math.min(spec.guests, Number(listing.max_guests)),
                cost_cents: Number(listing.cost_cents) * spec.nights,
                canceled_on: canceledOn,
            });
        }

        await transaction('booking').insert(bookings);
    });
}

/**
 * @param {import('knex').Knex} knex
 * @returns {Promise<void>}
 */
export async function down(knex) {
    await knex.transaction(async (transaction) => {
        const listings = await findDemoListings(transaction);
        const listingIds = listings.map(({listing_id}) => listing_id);
        if (!listingIds.length) return;

        await transaction('booking').whereIn('listing_id', listingIds).del();
    });
}
