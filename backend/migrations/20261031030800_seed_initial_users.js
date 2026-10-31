/**
 * @param {import('knex').Knex} knex
 * @returns {Promise<void>}
 */
export async function up(knex) {
    await knex.raw(`
        INSERT INTO app_user (firebase_uid, name, email, user_type)
        VALUES
            ('placeholder_admin_johnian_bunag', 'John Ian Buñag', 'johnian.bunag@sjsu.edu', 'admin'),
            ('placeholder_admin_bayjbnb', 'Admin User', 'admin.bayjbnb@ianbunag.dev', 'admin'),
            ('placeholder_host_bayjbnb', 'Host User', 'host.bayjbnb@ianbunag.dev', 'host'),
            ('placeholder_customer_bayjbnb', 'Customer User', 'customer.bayjbnb@ianbunag.dev', 'customer')
        ON DUPLICATE KEY UPDATE
            name = VALUES(name),
            user_type = VALUES(user_type)
    `);
}

/**
 * @param {import('knex').Knex} knex
 * @returns {Promise<void>}
 */
export async function down(knex) {
    await knex.raw(`
        DELETE FROM app_user
        WHERE email IN (
            'johnian.bunag@sjsu.edu',
            'admin.bayjbnb@ianbunag.dev',
            'host.bayjbnb@ianbunag.dev',
            'customer.bayjbnb@ianbunag.dev'
        )
    `);
}
