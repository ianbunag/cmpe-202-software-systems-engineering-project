-- Apply once to an existing database; new databases use listing_table.sql.
ALTER TABLE listing ADD COLUMN amenities TEXT NULL AFTER description;
