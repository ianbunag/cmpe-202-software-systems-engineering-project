import {dateFromToday, findDemoListings} from '../utils/demo-seed-helpers.js';

const REVIEW_TEMPLATES = new Map([
    [
        'Sea Cliff Terrace Residence|customer.bayjbnb@ianbunag.dev',
        {rating: 5, comment: 'Spotless rooms, ocean air right off the terrace, and effortless check-in. Would book again in a heartbeat.'},
    ],
    [
        'Sea Cliff Terrace Residence|sofia.alvarez@ianbunag.dev',
        {rating: 4, comment: 'Great location near Baker Beach and well-stocked kitchen. Parking was easy even on a busy weekend.'},
    ],
    [
        'Naglee Park Craftsman Suite|lucas.reed@ianbunag.dev',
        {rating: 5, comment: 'Quiet tree-lined block just minutes from SJSU. Cozy porch and super fast Wi-Fi for remote work.'},
    ],
    [
        'Naglee Park Craftsman Suite|claire.bennett@ianbunag.dev',
        {rating: 4, comment: 'Very comfortable Craftsman with plenty of space for our group. Clean linens and thoughtful host instructions.'},
    ],
    [
        'Harmon Avenue Resort Penthouse|sofia.alvarez@ianbunag.dev',
        {rating: 5, comment: 'Incredible Strip views from the balcony and convenient pool access. Everything matched the photos.'},
    ],
    [
        'Harmon Avenue Resort Penthouse|customer.bayjbnb@ianbunag.dev',
        {rating: 3, comment: 'Great skyline views and spacious rooms, though weekend street noise was noticeable at night.'},
    ],
    [
        'Bungalow Heaven Garden House|noah.kim@ianbunag.dev',
        {rating: 5, comment: 'Loved morning coffee under the pergola. Peaceful Pasadena neighborhood and reliable EV charger.'},
    ],
    [
        'Bungalow Heaven Garden House|lucas.reed@ianbunag.dev',
        {rating: 4, comment: 'Charming historic bungalow with modern touches and an easy check-in process.'},
    ],
    [
        'Shoreline Park Executive Home|claire.bennett@ianbunag.dev',
        {rating: 5, comment: 'Ideal base for visiting Mountain View offices—quiet street, great desk setup, and super clean.'},
    ],
    [
        'Catalina Avenue Pasadena Estate|lucas.reed@ianbunag.dev',
        {rating: 5, comment: 'Heated pool and large kitchen made our family reunion unforgettable. Plenty of parking for everyone.'},
    ],
    [
        'Santa Clara University Manor|noah.kim@ianbunag.dev',
        {rating: 4, comment: 'Very convenient walk to campus and spacious living room. Responsive host communication.'},
    ],
    [
        'Golden Gate Parkside Flat|claire.bennett@ianbunag.dev',
        {rating: 2, comment: 'Lovely Edwardian charm and proximity to Golden Gate Park, but street parking took a while to find.'},
    ],
    [
        'William Street Garden Bungalow|devon.patel@ianbunag.dev',
        {rating: 1, comment: 'Great garden setting, though the heater was loud overnight and the check-in instructions were confusing.'},
    ],
    [
        'Cabrillo Avenue Adobe Villa|sofia.alvarez@ianbunag.dev',
        {rating: 5, comment: 'Fresh citrus trees in the backyard and a warm, welcoming interior. Highly recommended.'},
    ],
]);

/**
 * @param {import('knex').Knex} knex
 * @returns {Promise<void>}
 */
export async function up(knex) {
    await knex.transaction(async (transaction) => {
        const listings = await findDemoListings(transaction);
        const listingIds = listings.map(({listing_id}) => listing_id);
        if (!listingIds.length) return;

        await transaction('review').whereIn('listing_id', listingIds).del();

        const cutoffDate = dateFromToday(-1);
        const eligibleBookings = await transaction('booking')
            .join('listing', 'listing.listing_id', 'booking.listing_id')
            .join('app_user', 'app_user.user_id', 'booking.user_id')
            .whereIn('booking.listing_id', listingIds)
            .whereNotNull('listing.approved_on')
            .whereNull('listing.deleted_on')
            .whereNull('booking.canceled_on')
            .where('booking.check_out_date', '<=', cutoffDate)
            .select(
                'booking.booking_id',
                'booking.listing_id',
                'booking.user_id',
                'listing.name as listing_name',
                'app_user.email as customer_email',
                transaction.raw("DATE_FORMAT(booking.check_out_date, '%Y-%m-%d') AS check_out_date"),
            )
            .orderBy(['listing.name', 'booking.check_in_date', 'booking.booking_id']);

        const rows = [];
        for (const booking of eligibleBookings) {
            const key = `${booking.listing_name}|${booking.customer_email}`;
            const template = REVIEW_TEMPLATES.get(key);
            if (!template) continue;

            const reviewDate = booking.check_out_date < cutoffDate ? booking.check_out_date : cutoffDate;
            rows.push({
                booking_id: booking.booking_id,
                listing_id: booking.listing_id,
                user_id: booking.user_id,
                rating: template.rating,
                comment: template.comment,
                created_at: `${reviewDate} 14:00:00`,
            });
        }

        if (rows.length) {
            await transaction('review').insert(rows);
        }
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

        await transaction('review').whereIn('listing_id', listingIds).del();
    });
}
