/**
 * @param {import('knex').Knex} knex
 * @returns {Promise<void>}
 */
export async function up(knex) {
    await knex.raw(`
        CREATE TABLE booking (
            booking_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

            listing_id BIGINT UNSIGNED NOT NULL,
            user_id BIGINT UNSIGNED NOT NULL,

            check_in_date DATE NOT NULL,
            check_out_date DATE NOT NULL,
            number_of_guests INT UNSIGNED NOT NULL,

            cost_cents BIGINT UNSIGNED NOT NULL,
            canceled_on TIMESTAMP NULL,

            CONSTRAINT fk_booking_listing
                FOREIGN KEY (listing_id)
                REFERENCES listing(listing_id),

            CONSTRAINT fk_booking_user
                FOREIGN KEY (user_id)
                REFERENCES app_user(user_id),

            CONSTRAINT chk_booking_dates
                CHECK (check_out_date > check_in_date),

            CONSTRAINT chk_booking_guests
                CHECK (number_of_guests > 0)
        )
    `);

    await knex.raw(`
        CREATE INDEX idx_booking_listing_dates
            ON booking(listing_id, check_in_date, check_out_date)
    `);

    await knex.raw(`
        CREATE INDEX idx_booking_user
            ON booking(user_id)
    `);
}

/**
 * @param {import('knex').Knex} knex
 * @returns {Promise<void>}
 */
export async function down(knex) {
    await knex.raw('DROP TABLE IF EXISTS booking');
}
