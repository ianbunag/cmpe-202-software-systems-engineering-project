import {DEMO_LISTINGS} from '../utils/demo-seed-data.js';
import {
    DEMO_HOST_SCOPE_EMAILS,
    findDemoListings,
    findUsersByEmail,
    timestampFromToday,
} from '../utils/demo-seed-helpers.js';

/**
 * @param {import('knex').Knex} knex
 * @returns {Promise<void>}
 */
export async function up(knex) {
    await knex.transaction(async (transaction) => {
        const usersByEmail = await findUsersByEmail(transaction, DEMO_HOST_SCOPE_EMAILS);
        for (const email of DEMO_HOST_SCOPE_EMAILS) {
            if (!usersByEmail.has(email)) {
                throw new Error(`Missing required host account for demo listing seed: ${email}`);
            }
        }

        const existing = await findDemoListings(transaction);
        const existingNames = new Set(existing.map((row) => row.name));

        for (const [name, item] of DEMO_LISTINGS.entries()) {
            if (existingNames.has(name)) continue;

            const {
                hostEmail,
                createdOffset,
                approvedOffset,
                deletedOffset,
                deletedByRole,
                ...columns
            } = item;
            const latestOffset = Math.max(createdOffset, approvedOffset ?? createdOffset, deletedOffset ?? createdOffset);

            await transaction('listing').insert({
                name,
                ...columns,
                host_id: usersByEmail.get(hostEmail).user_id,
                approved_on: approvedOffset === null ? null : timestampFromToday(approvedOffset),
                deleted_on: deletedOffset === null ? null : timestampFromToday(deletedOffset),
                deleted_by_role: deletedByRole,
                created_at: timestampFromToday(createdOffset),
                updated_at: timestampFromToday(latestOffset),
            });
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

        await transaction('listing').whereIn('listing_id', listingIds).del();
    });
}
