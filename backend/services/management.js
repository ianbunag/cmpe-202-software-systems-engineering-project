const LISTING_COLUMNS = [
    'listing_id', 'host_id', 'name', 'description', 'amenities',
    'street_address', 'city', 'state', 'zip_code',
    'phone_number', 'email', 'check_in_time', 'check_out_time',
    'operating_hours_start', 'operating_hours_end', 'cost_cents', 'max_guests',
    'approved_on', 'deleted_on', 'created_at', 'updated_at',
].map((column) => `listing.${column}`);

function toIsoString(value) {
    if (!value) return null;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function deriveListingStatus(row) {
    if (row.deleted_on) return 'removed';
    if (row.approved_on) return 'approved';
    return 'pending';
}

export function shapeManagedListing(row, photoIds = []) {
    return {
        listing_id: String(row.listing_id),
        name: row.name,
        description: row.description,
        amenities: row.amenities ?? null,
        street_address: row.street_address,
        city: row.city,
        state: row.state,
        zip_code: row.zip_code,
        phone_number: row.phone_number,
        email: row.email ?? null,
        check_in_time: row.check_in_time,
        check_out_time: row.check_out_time,
        operating_hours_start: row.operating_hours_start ?? null,
        operating_hours_end: row.operating_hours_end ?? null,
        cost_cents: Number(row.cost_cents),
        max_guests: Number(row.max_guests),
        status: deriveListingStatus(row),
        approved_on: toIsoString(row.approved_on),
        deleted_on: toIsoString(row.deleted_on),
        created_at: toIsoString(row.created_at),
        updated_at: toIsoString(row.updated_at),
        host: {
            host_id: String(row.host_id),
            name: row.host_name ?? null,
            email: row.host_email ?? null,
        },
        photo_ids: photoIds,
    };
}

/**
 * Fetches all listings across every host and approval/deletion status.
 */
export async function findAllListings(database) {
    const rows = await database('listing')
        .join('app_user', 'app_user.user_id', 'listing.host_id')
        .select(...LISTING_COLUMNS, 'app_user.name as host_name', 'app_user.email as host_email')
        .orderBy([{column: 'listing.created_at', order: 'desc'}, {column: 'listing.listing_id', order: 'desc'}]);
    if (!rows.length) return [];

    const photos = await database('listing_photo')
        .select('photo_id', 'listing_id')
        .whereIn('listing_id', rows.map(({listing_id: id}) => id))
        .orderBy([{column: 'listing_id'}, {column: 'display_order'}, {column: 'photo_id'}]);

    return rows.map((row) => shapeManagedListing(
        row,
        photos.filter((photo) => String(photo.listing_id) === String(row.listing_id)).map(({photo_id: id}) => String(id)),
    ));
}

/**
 * Soft-deletes a listing by setting deleted_on and updated_at on the listing row only.
 * Child tables (booking, listing_photo, listing_availability) are untouched so active
 * bookings remain fetch-able without errors or data corruption.
 *
 * Returns 'ok', 'already-removed', or 'not-found'.
 */
export async function removeListing(database, listingId) {
    const updated = await database('listing')
        .where('listing_id', listingId)
        .whereNull('deleted_on')
        .update({
            deleted_on: database.fn.now(),
            deleted_by_role: 'admin',
            updated_at: database.fn.now(),
        });
    if (updated === 1) return 'ok';

    const existing = await database('listing').where('listing_id', listingId).first('listing_id');
    return existing ? 'already-removed' : 'not-found';
}
