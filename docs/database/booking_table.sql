CREATE TABLE booking (
    booking_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    listing_id BIGINT UNSIGNED NOT NULL,
    user_id BIGINT UNSIGNED NOT NULL,

    check_in_date DATE NOT NULL,
    check_out_date DATE NOT NULL,
    number_of_guests INT UNSIGNED NOT NULL,

    cost_cents BIGINT UNSIGNED NOT NULL,

    created_on TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    canceled_on TIMESTAMP NULL,

    CONSTRAINT fk_booking_listing
        FOREIGN KEY (listing_id)
        REFERENCES listing(listing_id),

    CONSTRAINT fk_booking_user
        FOREIGN KEY (user_id)
        REFERENCES app_user(user_id),

    CONSTRAINT chk_booking_dates
        CHECK (check_out_date > check_in_date),

    CONSTRAINT chk_booking_max_stay
        CHECK (DATEDIFF(check_out_date, check_in_date) <= 14),

    CONSTRAINT chk_booking_guests
        CHECK (number_of_guests > 0)
);
