/**
 * @param {import('knex').Knex} knex
 * @returns {Promise<void>}
 */
export async function up(knex) {
    await knex.raw(`
        CREATE TABLE listing (
            listing_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

            host_id BIGINT UNSIGNED NOT NULL,

            name VARCHAR(200) NOT NULL,
            description TEXT NOT NULL,
            amenities TEXT NULL,

            street_address VARCHAR(250) NOT NULL,
            city VARCHAR(100) NOT NULL,
            state VARCHAR(100) NOT NULL,
            zip_code VARCHAR(20) NOT NULL,

            latitude DECIMAL(9,6),
            longitude DECIMAL(9,6),
            place_id VARCHAR(255),

            phone_number VARCHAR(30) NOT NULL,
            email VARCHAR(255),

            check_in_time TIME NOT NULL,
            check_out_time TIME NOT NULL,
            operating_hours_start TIME,
            operating_hours_end TIME,

            cost_cents BIGINT UNSIGNED NOT NULL,
            max_guests INT UNSIGNED NOT NULL,

            approved_on TIMESTAMP NULL,
            deleted_on TIMESTAMP NULL,

            created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

            CONSTRAINT fk_listing_host
                FOREIGN KEY (host_id)
                REFERENCES app_user(user_id),

            CONSTRAINT chk_listing_cost
                CHECK (cost_cents >= 0),

            CONSTRAINT chk_listing_guests
                CHECK (max_guests > 0),

            CONSTRAINT chk_latitude
                CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90),

            CONSTRAINT chk_longitude
                CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180),

            CONSTRAINT chk_operating_hours
                CHECK (
                    operating_hours_start IS NULL
                    OR operating_hours_end IS NULL
                    OR operating_hours_start < operating_hours_end
                )
        )
    `);

    await knex.raw(`
        CREATE INDEX idx_listing_host_active
            ON listing(host_id, deleted_on)
    `);

    await knex.raw(`
        CREATE INDEX idx_listing_location
            ON listing(city, state)
    `);

    await knex.raw(`
        CREATE INDEX idx_listing_active
            ON listing(deleted_on)
    `);
}

/**
 * @param {import('knex').Knex} knex
 * @returns {Promise<void>}
 */
export async function down(knex) {
    await knex.raw('DROP TABLE IF EXISTS listing');
}
