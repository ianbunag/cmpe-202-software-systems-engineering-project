CREATE TABLE listing_amenity (
    listing_id BIGINT UNSIGNED NOT NULL,
    amenity_id BIGINT UNSIGNED NOT NULL,

    PRIMARY KEY (listing_id, amenity_id),

    CONSTRAINT fk_listing_amenity_listing
        FOREIGN KEY (listing_id)
        REFERENCES listing(listing_id)
        ON DELETE CASCADE,

    CONSTRAINT fk_listing_amenity_amenity
        FOREIGN KEY (amenity_id)
        REFERENCES amenity(amenity_id)
        ON DELETE CASCADE
);
