import {findReviewDetails, LISTING_COLUMNS, toRental} from './rentals.js';

// Host readers may see pending listings too, but never soft-deleted listings.
export async function findListing(database, listingId, viewerId) {
    const listing = await database('listing')
        .select([...LISTING_COLUMNS, 'host_id'])
        .where({listing_id: listingId})
        .whereNull('deleted_on')
        .first();
    if (!listing) return null;

    const [photos, bookings, availability, reviewDetails] = await Promise.all([
        database('listing_photo').select('photo_id').where({listing_id: listingId})
            .orderBy([{column: 'display_order'}, {column: 'photo_id'}]),
        database('booking').where({listing_id: listingId}).whereNull('canceled_on').count({count: '*'}).first(),
        database('listing_availability')
            .select('schedule_type', 'day_of_week', 'start_time', 'end_time', 'is_available',
                database.raw("DATE_FORMAT(availability_date, '%Y-%m-%d') AS availability_date"))
            .where({listing_id: listingId})
            .orderBy(['schedule_type', 'availability_date', 'day_of_week', 'start_time']),
        findReviewDetails(database, listing.listing_id),
    ]);
    const rental = toRental(listing, null, {
        availableTimes: [], scheduleOpen: false, hasBookingConflict: false,
        timesBooked: Number(bookings.count), photoIds: [],
        ...reviewDetails,
    });
    return {
        ...rental,
        isOwner: viewerId != null && String(listing.host_id) === String(viewerId),
        photos: photos.map(({photo_id}) => ({id: String(photo_id), url: `/host/listings/${rental.id}/photos/${photo_id}`})),
        availability: availability.map((row) => ({...row, is_available: Boolean(row.is_available)})),
    };
}

export async function findListingPhoto(database, listingId, photoId) {
    return database('listing_photo as photo')
        .join('listing', 'listing.listing_id', 'photo.listing_id')
        .where({'photo.photo_id': photoId, 'photo.listing_id': listingId})
        .whereNull('listing.deleted_on')
        .first('photo.mime_type', 'photo.photo_data');
}

async function ownedListing(database, listingId, hostId, lock = false) {
    const query = database('listing').select([...LISTING_COLUMNS, 'host_id', 'place_id'])
        .where({listing_id: listingId}).whereNull('deleted_on');
    if (lock) query.forUpdate();
    const listing = await query.first();
    if (!listing) throw Object.assign(new Error('Listing not found.'), {status: 404});
    if (hostId == null || String(listing.host_id) !== String(hostId)) {
        throw Object.assign(new Error('Only the owner can edit this listing.'), {status: 403, code: 'LISTING_NOT_OWNED'});
    }
    return listing;
}

export async function getListingForEdit(database, listingId, hostId) {
    const record = await ownedListing(database, listingId, hostId);
    const photos = await database('listing_photo')
        .select('photo_id', 'original_filename', 'mime_type').where({listing_id: listingId})
        .orderBy([{column: 'display_order'}, {column: 'photo_id'}]);
    const availability = await database('listing_availability')
        .select('schedule_type', 'day_of_week', 'start_time', 'end_time', 'is_available',
            database.raw("DATE_FORMAT(availability_date, '%Y-%m-%d') AS availability_date"))
        .where({listing_id: listingId}).orderBy(['schedule_type', 'availability_date', 'day_of_week', 'start_time']);
    // Never expose owner account fields or BLOBs in the edit JSON.
    const listing = Object.fromEntries([...LISTING_COLUMNS, 'place_id'].map((column) => [column, record[column]]));
    return {listing, availability: availability.map((row) => ({...row, is_available: Boolean(Number(row.is_available))})), photos: photos.map((photo) => ({
        ...photo, url: `/host/listings/${listingId}/photos/${photo.photo_id}`,
    }))};
}

export async function updateListing(database, listingId, hostId, {listing, photos, availability}) {
    return database.transaction(async (transaction) => {
        // Recheck ownership under a lock, not only before parsing the upload.
        await ownedListing(transaction, listingId, hostId, true);
        await transaction('listing').where({listing_id: listingId, host_id: hostId}).whereNull('deleted_on')
            .update({...listing, updated_at: transaction.fn.now()});
        await transaction('listing_photo').where({listing_id: listingId}).del();
        for (const photo of photos) await transaction('listing_photo').insert({...photo, listing_id: listingId});
        if (availability !== undefined) {
            await transaction('listing_availability').where({listing_id: listingId}).del();
            if (availability.length) await transaction('listing_availability').insert(availability.map((row) => ({...row, listing_id: listingId})));
        }
        return String(listingId);
    });
}

export async function deleteListing(database, listingId, hostId) {
    if (hostId == null) throw new Error('Listing deletion is forbidden.');
    // A single conditional UPDATE checks current ownership atomically. Keep
    // bookings, photos, and schedules for history; active reads hide this row.
    const affected = await database('listing')
        .where({listing_id: listingId, host_id: hostId}).whereNull('deleted_on')
        .update({deleted_on: database.fn.now(), deleted_by_role: 'host', updated_at: database.fn.now()});
    if (affected !== 1) throw new Error('Listing deletion is forbidden.');
}

export async function createListing(database, hostId, {listing, photos, availability = []}) {
    return database.transaction(async (transaction) => {
        const [listingId] = await transaction('listing').insert({
            ...listing,
            host_id: hostId,
            approved_on: null,
            deleted_on: null,
        });
        if (!listingId) throw new Error('The listing could not be created.');
        if (photos.length) {
            // Separate inserts keep each BLOB query within the per-file limit.
            for (const photo of photos) {
                await transaction('listing_photo').insert({...photo, listing_id: listingId});
            }
        }
        if (availability.length) await transaction('listing_availability').insert(availability.map((row) => ({...row, listing_id: listingId})));
        return String(listingId);
    });
}
