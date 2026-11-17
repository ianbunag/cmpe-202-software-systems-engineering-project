/**
 * @param {import('knex').Knex} knex
 * @returns {Promise<void>}
 */
export async function up(knex) {
    await knex('app_user')
        .insert([
            {
                firebase_uid: 'placeholder_admin_johnian_bunag',
                name: 'John Ian Buñag',
                email: 'johnian.bunag@sjsu.edu',
                user_type: 'admin',
            },
            {
                firebase_uid: 'placeholder_admin_bayjbnb',
                name: 'Admin User',
                email: 'admin.bayjbnb@ianbunag.dev',
                user_type: 'admin',
            },
            {
                firebase_uid: 'placeholder_host_bayjbnb',
                name: 'Host User',
                email: 'host.bayjbnb@ianbunag.dev',
                user_type: 'host',
            },
            {
                firebase_uid: 'placeholder_customer_bayjbnb',
                name: 'Customer User',
                email: 'customer.bayjbnb@ianbunag.dev',
                user_type: 'customer',
            },
        ])
        .onConflict('email')
        .merge(['name', 'user_type']);
}

/**
 * @param {import('knex').Knex} knex
 * @returns {Promise<void>}
 */
// eslint-disable-next-line no-unused-vars
export async function down(knex) {
    // Intentionally a no-op: Preserve seeded user accounts during rollback to safeguard
    // referential integrity with dependent relational entities (such as properties,
    // reservations, reviews, and transaction records) that reference these user IDs.
}
