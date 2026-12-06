const ID_PATTERN = /^[1-9]\d{0,19}$/;

// What each review decision stamps on a pending listing. Rejecting soft-deletes it so
// existing references stay valid and the listing never reaches the public search.
const REVIEW_COLUMNS = {approve: 'approved_on', reject: 'deleted_on'};

const LISTING_COLUMNS = [
    'listing_id', 'host_id', 'name', 'description', 'amenities',
    'street_address', 'city', 'state', 'zip_code',
    'phone_number', 'email', 'check_in_time', 'check_out_time',
    'operating_hours_start', 'operating_hours_end', 'cost_cents', 'max_guests', 'created_at',
].map((column) => `listing.${column}`);

// Returns the id as a string, or null when it cannot be a valid id.
export function parseListingId(value) {
    return typeof value === 'string' && ID_PATTERN.test(value) ? value : null;
}

function toIsoString(value) {
    if (!value) return null;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function shapePendingListing(row, photoIds = []) {
    return {
        listing_id: row.listing_id,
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
        max_guests: row.max_guests,
        submitted_on: toIsoString(row.created_at),
        host: {host_id: row.host_id, name: row.host_name, email: row.host_email},
        photo_ids: photoIds,
    };
}

// Pending means never approved and not deleted, the same definition the dashboard uses.
export async function findPendingListings(database) {
    const rows = await database('listing')
        .join('app_user', 'app_user.user_id', 'listing.host_id')
        .select(...LISTING_COLUMNS, 'app_user.name as host_name', 'app_user.email as host_email')
        .whereNull('listing.approved_on')
        .whereNull('listing.deleted_on')
        .orderBy([{column: 'listing.created_at'}, {column: 'listing.listing_id'}]);
    if (!rows.length) return [];

    const photos = await database('listing_photo')
        .select('photo_id', 'listing_id')
        .whereIn('listing_id', rows.map(({listing_id: id}) => id))
        .orderBy([{column: 'listing_id'}, {column: 'display_order'}, {column: 'photo_id'}]);

    return rows.map((row) => shapePendingListing(
        row,
        photos.filter((photo) => String(photo.listing_id) === String(row.listing_id)).map(({photo_id: id}) => String(id)),
    ));
}

/**
 * Approves or rejects a listing that is still pending.
 *
 * The pending conditions are part of the UPDATE itself, so two admins reviewing the
 * same listing at once cannot both succeed. Returns 'ok', 'already-reviewed' or 'not-found'.
 */
export async function reviewListing(database, listingId, decision) {
    const column = REVIEW_COLUMNS[decision];
    if (!column) throw new RangeError(`Unknown review decision: ${decision}`);

    const updated = await database('listing')
        .where('listing_id', listingId)
        .whereNull('approved_on')
        .whereNull('deleted_on')
        .update({[column]: database.fn.now(), ...(decision === 'reject' ? {deleted_by_role: 'admin'} : {})});
    if (updated) return 'ok';

    const existing = await database('listing').where('listing_id', listingId).first('listing_id');
    return existing ? 'already-reviewed' : 'not-found';
}

// Admins can see the photos of a listing in any state, unlike the public photo route.
export async function findListingPhoto(database, listingId, photoId) {
    return database('listing_photo')
        .where({photo_id: photoId, listing_id: listingId})
        .first('mime_type', 'photo_data');
}
