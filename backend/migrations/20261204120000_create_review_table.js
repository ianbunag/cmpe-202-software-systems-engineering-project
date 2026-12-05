/**
 * @param {import('knex').Knex} knex
 * @returns {Promise<void>}
 */
export async function up(knex) {
    // The unique booking_id allows one review per reservation even if two requests race.
    await knex.raw(`
        CREATE TABLE review (
            review_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

            booking_id BIGINT UNSIGNED NOT NULL,
            listing_id BIGINT UNSIGNED NOT NULL,
            user_id BIGINT UNSIGNED NOT NULL,

            rating TINYINT UNSIGNED NOT NULL,
            comment TEXT NOT NULL,

            created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

            CONSTRAINT uq_review_booking
                UNIQUE (booking_id),

            CONSTRAINT fk_review_booking
                FOREIGN KEY (booking_id)
                REFERENCES booking(booking_id),

            CONSTRAINT fk_review_listing
                FOREIGN KEY (listing_id)
                REFERENCES listing(listing_id),

            CONSTRAINT fk_review_user
                FOREIGN KEY (user_id)
                REFERENCES app_user(user_id),

            CONSTRAINT chk_review_rating
                CHECK (rating BETWEEN 1 AND 5)
        )
    `);

    await knex.raw(`
        CREATE INDEX idx_review_listing
            ON review(listing_id, created_at)
    `);
}

/**
 * @param {import('knex').Knex} knex
 * @returns {Promise<void>}
 */
export async function down(knex) {
    await knex.raw('DROP TABLE IF EXISTS review');
}
