CREATE INDEX idx_listing_host
    ON listing(host_id);

CREATE INDEX idx_listing_location
    ON listing(city, state, zip_code);

CREATE INDEX idx_listing_active
    ON listing(deleted_on);

CREATE INDEX idx_listing_approved
    ON listing(approved_on);

CREATE INDEX idx_listing_guest_capacity
    ON listing(max_guests);

CREATE INDEX idx_photo_listing
    ON listing_photo(listing_id);

CREATE INDEX idx_booking_listing_dates
    ON booking(listing_id, check_in_date, check_out_date);

CREATE INDEX idx_booking_listing_active_dates
    ON booking(listing_id, canceled_on, check_in_date, check_out_date);

CREATE INDEX idx_booking_user
    ON booking(user_id);

CREATE INDEX idx_booking_created
    ON booking(created_on);

CREATE INDEX idx_availability_listing_dates
    ON listing_availability(listing_id, available_from, available_to);

CREATE INDEX idx_review_listing
    ON review(listing_id);

CREATE INDEX idx_listing_amenity_listing
    ON listing_amenity(listing_id);
