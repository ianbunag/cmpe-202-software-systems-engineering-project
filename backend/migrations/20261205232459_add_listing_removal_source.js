/**
 * @param {import('knex').Knex} knex
 * @returns {Promise<void>}
 */
export async function up(knex) {
    // Existing deletions have no trustworthy actor information; retain NULL.
    await knex.raw("ALTER TABLE listing ADD COLUMN deleted_by_role ENUM('host', 'admin') NULL AFTER deleted_on");
}

/**
 * @param {import('knex').Knex} knex
 * @returns {Promise<void>}
 */
export async function down(knex) {
    await knex.raw('ALTER TABLE listing DROP COLUMN deleted_by_role');
}
