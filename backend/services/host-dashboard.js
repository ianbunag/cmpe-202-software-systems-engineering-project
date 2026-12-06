import {getDateRange, listingStatus} from '../utils/admin-analytics.js';
import {buildHostAnalytics, currentOrUpcoming} from '../utils/host-analytics.js';

const LISTING_FIELDS = [
    'name', 'street_address', 'city', 'state', 'zip_code',
    'max_guests', 'approved_on', 'deleted_on', 'deleted_by_role', 'updated_at',
];

function ownedListings(database, hostId, zipCode) {
    const query = database('listing').where('listing.host_id', hostId);
    if (zipCode) query.whereRaw('LEFT(listing.zip_code, 5) = ?', [zipCode]);
    return query;
}

function ownBookings(database, hostId, zipCode) {
    // Never use the public visibility helper here: removed listings still have
    // outstanding bookings. Scope the join itself to the verified host instead.
    const query = database('booking')
        .join('listing', 'listing.listing_id', 'booking.listing_id')
        .where('listing.host_id', hostId);
    if (zipCode) query.whereRaw('LEFT(listing.zip_code, 5) = ?', [zipCode]);
    return query;
}

function bookingDates(database) {
    return [
        database.raw("DATE_FORMAT(booking.check_in_date, '%Y-%m-%d') AS check_in_date"),
        database.raw("DATE_FORMAT(booking.check_out_date, '%Y-%m-%d') AS check_out_date"),
        database.raw("DATE_FORMAT(booking.canceled_on, '%Y-%m-%d') AS canceled_on"),
    ];
}

export function toOwnedListing(row) {
    return {
        id: String(row.listing_id), name: row.name,
        street_address: row.street_address, city: row.city, state: row.state, zip_code: row.zip_code,
        cost_cents: String(row.cost_cents), max_guests: Number(row.max_guests),
        status: listingStatus(row), deleted_by_role: row.deleted_by_role ?? null,
        updated_at: row.updated_at ? new Date(row.updated_at).toISOString() : null,
    };
}

export async function listOwnedListings(database, hostId) {
    const rows = await ownedListings(database, hostId)
        .select(
            ...LISTING_FIELDS.map((field) => `listing.${field}`),
            database.raw('CAST(listing.listing_id AS CHAR) AS listing_id'),
            database.raw('CAST(listing.cost_cents AS CHAR) AS cost_cents'),
        )
        .orderBy([{column: 'listing.updated_at', order: 'desc'}, {column: 'listing.listing_id', order: 'desc'}]);
    return rows.map(toOwnedListing);
}

export async function getHostAnalytics(database, hostId, {today, days, zipCode}) {
    const range = getDateRange(today, days);
    const [listings, bookings] = await Promise.all([
        ownedListings(database, hostId, zipCode)
            .select(database.raw('CAST(listing.listing_id AS CHAR) AS listing_id'), 'zip_code', 'approved_on', 'deleted_on'),
        ownBookings(database, hostId, zipCode)
            .select(database.raw('CAST(booking.listing_id AS CHAR) AS listing_id'), ...bookingDates(database))
            .where('booking.check_in_date', '<=', range.to)
            .where('booking.check_out_date', '>', range.from),
    ]);
    return buildHostAnalytics({today, days, zipCode, listings, bookings});
}

export async function getHostBookings(database, hostId, {today, days, zipCode}) {
    const range = getDateRange(today, days);
    const rows = await ownBookings(database, hostId, zipCode)
        .join('app_user as customer', 'customer.user_id', 'booking.user_id')
        .select(
            database.raw('CAST(booking.booking_id AS CHAR) AS booking_id'),
            database.raw('CAST(booking.listing_id AS CHAR) AS listing_id'),
            database.raw('CAST(booking.cost_cents AS CHAR) AS cost_cents'), 'booking.number_of_guests',
            'listing.name as listing_name', 'listing.zip_code', 'listing.approved_on', 'listing.deleted_on',
            'listing.deleted_by_role', 'customer.name as customer_name', 'customer.email as customer_email',
            ...bookingDates(database),
        )
        .whereNull('booking.canceled_on')
        .where('booking.check_out_date', '>', today)
        .where('booking.check_in_date', '<=', range.to)
        .orderBy(['booking.check_in_date', 'booking.booking_id']);
    return rows.flatMap((row) => {
        const status = currentOrUpcoming(row, today, days);
        if (!status) return [];
        return [{
            id: String(row.booking_id), listing_id: String(row.listing_id), listing_name: row.listing_name,
            zip_code: row.zip_code, listing_status: listingStatus(row), deleted_by_role: row.deleted_by_role ?? null,
            customer: {name: row.customer_name, email: row.customer_email},
            check_in_date: row.check_in_date, check_out_date: row.check_out_date,
            number_of_guests: Number(row.number_of_guests), cost_cents: String(row.cost_cents), status,
        }];
    });
}
