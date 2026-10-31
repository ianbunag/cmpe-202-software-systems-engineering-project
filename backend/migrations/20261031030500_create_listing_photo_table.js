/**
 * @param {import('knex').Knex} knex
 * @returns {Promise<void>}
 */
export async function up(knex) {
    await knex.raw(`
        CREATE TABLE listing_photo (
            photo_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

            listing_id BIGINT UNSIGNED NOT NULL,
            original_filename VARCHAR(255),
            mime_type VARCHAR(100) NOT NULL,
            photo_data LONGBLOB NOT NULL,

            display_order INT UNSIGNED NOT NULL DEFAULT 1,
            uploaded_on TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_on TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

            CONSTRAINT fk_photo_listing
                FOREIGN KEY (listing_id)
                REFERENCES listing(listing_id)
                ON DELETE CASCADE,

            CONSTRAINT chk_photo_order
                CHECK (display_order > 0)
        )
    `);

    await knex.raw(`
        CREATE INDEX idx_photo_listing
            ON listing_photo(listing_id)
    `);
}

/**
 * @param {import('knex').Knex} knex
 * @returns {Promise<void>}
 */
export async function down(knex) {
    await knex.raw('DROP TABLE IF EXISTS listing_photo');
}
