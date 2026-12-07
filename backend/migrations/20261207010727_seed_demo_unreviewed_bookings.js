import {
    dateFromToday,
    findDemoListings,
    findUsersByEmail,
} from '../utils/demo-seed-helpers.js';

const TARGET_CUSTOMERS = [
    'customer.bayjbnb@ianbunag.dev',
    'lucas.reed@ianbunag.dev',
    'sofia.alvarez@ianbunag.dev',
    'noah.kim@ianbunag.dev',
    'claire.bennett@ianbunag.dev',
];

const TARGET_LISTINGS = new Map([
    ['Ninth Street Arts Residence', {nights: 3, guests: 2, startOffsets: [-125, -120, -115, -110, -105]}],
    ['Athens Street Desert Oasis', {nights: 2, guests: 3, startOffsets: [-124, -119, -114, -109, -104]}],
]);

/**
 * @param {import('knex').Knex} knex
 * @returns {Promise<void>}
 */
export async function up(knex) {
    await knex.transaction(async (transaction) => {
        const demoListings = await findDemoListings(transaction);
        const listingsByName = new Map(demoListings.map((row) => [row.name, row]));
        const customersByEmail = await findUsersByEmail(transaction, TARGET_CUSTOMERS);

        const bookings = [];
        for (const [name, {nights, guests, startOffsets}] of TARGET_LISTINGS.entries()) {
            const listing = listingsByName.get(name);
            for (const [index, email] of TARGET_CUSTOMERS.entries()) {
                const startOffset = startOffsets[index];
                bookings.push({
                    listing_id: listing.listing_id,
                    user_id: customersByEmail.get(email).user_id,
                    check_in_date: dateFromToday(startOffset),
                    check_out_date: dateFromToday(startOffset + nights),
                    number_of_guests: guests,
                    cost_cents: Number(listing.cost_cents) * nights,
                    canceled_on: null,
                });
            }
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
        const demoListings = await findDemoListings(transaction);
        const listingsByName = new Map(demoListings.map((row) => [row.name, row]));
        const customersByEmail = await findUsersByEmail(transaction, TARGET_CUSTOMERS);
        const customerIds = [...customersByEmail.values()].map(({user_id}) => user_id);
        if (!customerIds.length) return;

        for (const [name, {nights}] of TARGET_LISTINGS.entries()) {
            const listing = listingsByName.get(name);
            if (!listing) continue;

            const rows = await transaction('booking')
                .where('listing_id', listing.listing_id)
                .where('cost_cents', Number(listing.cost_cents) * nights)
                .whereIn('user_id', customerIds)
                .whereNull('canceled_on')
                .select('booking_id');
            const bookingIds = rows.map(({booking_id}) => booking_id);
            if (!bookingIds.length) continue;

            await transaction('review').whereIn('booking_id', bookingIds).del();
            await transaction('booking').whereIn('booking_id', bookingIds).del();
        }
    });
}
