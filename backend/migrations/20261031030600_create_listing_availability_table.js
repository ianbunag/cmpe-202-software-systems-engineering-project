/**
 * @param {import('knex').Knex} knex
 * @returns {Promise<void>}
 */
export async function up(knex) {
    await knex.raw(`
        CREATE TABLE listing_availability (
            availability_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

            listing_id BIGINT UNSIGNED NOT NULL,

            -- Weekly rows define the default schedule for a day of the week.
            -- Date override rows take precedence for a specific calendar date.
            schedule_type ENUM('weekly', 'date_override') NOT NULL,
            day_of_week TINYINT UNSIGNED NULL,
            availability_date DATE NULL,

            start_time TIME NOT NULL,
            end_time TIME NOT NULL,
            is_available BOOLEAN NOT NULL DEFAULT TRUE,

            created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

            CONSTRAINT fk_availability_listing
                FOREIGN KEY (listing_id)
                REFERENCES listing(listing_id)
                ON DELETE CASCADE,

            CONSTRAINT chk_availability_weekday
                CHECK (day_of_week IS NULL OR day_of_week BETWEEN 0 AND 6),

            CONSTRAINT chk_availability_window
                CHECK (start_time < end_time),

            CONSTRAINT chk_availability_schedule_target
                CHECK (
                    (schedule_type = 'weekly'
                        AND day_of_week IS NOT NULL
                        AND availability_date IS NULL)
                    OR
                    (schedule_type = 'date_override'
                        AND day_of_week IS NULL
                        AND availability_date IS NOT NULL)
                )
        )
    `);

    await knex.raw(`
        CREATE INDEX idx_availability_listing_date
            ON listing_availability(listing_id, availability_date)
    `);

    await knex.raw(`
        CREATE INDEX idx_availability_listing_weekday
            ON listing_availability(listing_id, day_of_week)
    `);
}

/**
 * @param {import('knex').Knex} knex
 * @returns {Promise<void>}
 */
export async function down(knex) {
    await knex.raw('DROP TABLE IF EXISTS listing_availability');
}
