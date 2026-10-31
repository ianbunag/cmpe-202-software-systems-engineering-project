/**
 * @param {import('knex').Knex} knex
 * @returns {Promise<void>}
 */
export async function up(knex) {
    await knex.raw(`
        CREATE TABLE app_user (
            user_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            firebase_uid VARCHAR(128) NOT NULL,
            name VARCHAR(150) NOT NULL,
            email VARCHAR(255) NOT NULL UNIQUE,
            user_type ENUM('customer', 'host', 'admin') NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE KEY idx_app_user_firebase_uid (firebase_uid)
        )
    `);
}

/**
 * @param {import('knex').Knex} knex
 * @returns {Promise<void>}
 */
export async function down(knex) {
    await knex.raw('DROP TABLE IF EXISTS app_user');
}
