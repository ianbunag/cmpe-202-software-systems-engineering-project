CREATE INDEX idx_listing_host_active
    ON listing(host_id, deleted_on);

CREATE INDEX idx_listing_location
    ON listing(city, state);

CREATE INDEX idx_listing_active
    ON listing(deleted_on);

CREATE INDEX idx_photo_listing
    ON listing_photo(listing_id);

CREATE INDEX idx_availability_listing_date
    ON listing_availability(listing_id, availability_date);

CREATE INDEX idx_availability_listing_weekday
    ON listing_availability(listing_id, day_of_week);

CREATE INDEX idx_booking_listing_dates
    ON booking(listing_id, check_in_date, check_out_date);

CREATE INDEX idx_booking_user
    ON booking(user_id);
