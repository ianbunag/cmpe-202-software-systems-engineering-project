import {DEMO_USERS} from '../utils/demo-seed-data.js';

/**
 * @param {import('knex').Knex} knex
 * @returns {Promise<void>}
 */
export async function up(knex) {
    const rows = [...DEMO_USERS.entries()].map(([email, user]) => ({email, ...user}));
    await knex('app_user')
        .insert(rows)
        .onConflict('email')
        .merge(['name', 'user_type']);
}

/**
 * @param {import('knex').Knex} knex
 * @returns {Promise<void>}
 */
export async function down(knex) {
    await knex('app_user')
        .whereIn('email', [...DEMO_USERS.keys()])
        .del();
}
