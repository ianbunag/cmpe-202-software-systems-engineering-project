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
