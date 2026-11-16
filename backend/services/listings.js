import {LISTING_COLUMNS, toRental} from './rentals.js';

// Host readers may see pending listings too, but never soft-deleted listings.
export async function findListing(database, listingId, viewerId) {
    const listing = await database('listing')
        .select([...LISTING_COLUMNS, 'host_id'])
        .where({listing_id: listingId})
        .whereNull('deleted_on')
        .first();
    if (!listing) return null;

    const [photos, bookings, availability] = await Promise.all([
        database('listing_photo').select('photo_id').where({listing_id: listingId})
            .orderBy([{column: 'display_order'}, {column: 'photo_id'}]),
        database('booking').where({listing_id: listingId}).whereNull('canceled_on').count({count: '*'}).first(),
        database('listing_availability')
            .select('schedule_type', 'day_of_week', 'start_time', 'end_time', 'is_available',
                database.raw("DATE_FORMAT(availability_date, '%Y-%m-%d') AS availability_date"))
            .where({listing_id: listingId})
            .orderBy(['schedule_type', 'availability_date', 'day_of_week', 'start_time']),
    ]);
    const rental = toRental(listing, null, {
        availableTimes: [], scheduleOpen: false, hasBookingConflict: false,
        timesBooked: Number(bookings.count), photoIds: [],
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

export async function createListing(database, hostId, {listing, photos}) {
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
        return String(listingId);
    });
}
