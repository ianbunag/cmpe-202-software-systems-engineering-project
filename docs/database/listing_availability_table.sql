CREATE TABLE listing_availability (
    availability_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    listing_id BIGINT UNSIGNED NOT NULL,
    available_from DATETIME NOT NULL,
    available_to DATETIME NOT NULL,

    CONSTRAINT fk_availability_listing
        FOREIGN KEY (listing_id)
        REFERENCES listing(listing_id)
        ON DELETE CASCADE,

    CONSTRAINT chk_availability_range
        CHECK (available_to > available_from)
);
