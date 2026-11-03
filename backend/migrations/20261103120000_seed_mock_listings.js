import {crc32, deflateSync} from 'node:zlib';

const HOST_EMAIL = 'host.bayjbnb@ianbunag.dev';
const CUSTOMER_EMAIL = 'customer.bayjbnb@ianbunag.dev';

const ALL_DAY = {start_time: '00:00:00', end_time: '23:59:59'};
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

// Each mock listing is identified by name so the down migration only removes seeded rows.
const LISTINGS = [
    {
        listing: {
            name: 'Downtown San Jose Loft',
            description: 'A bright loft within walking distance of SAP Center, San Pedro Square, and SJSU.',
            amenities: 'Wi-Fi, kitchen, washer and dryer, street parking',
            street_address: '50 W San Fernando St', city: 'San Jose', state: 'CA', zip_code: '95113',
            latitude: 37.333500, longitude: -121.890800,
            phone_number: '+1 (408) 555-0101', email: 'loft@example.com',
            check_in_time: '15:00:00', check_out_time: '11:00:00',
            operating_hours_start: '08:00:00', operating_hours_end: '20:00:00',
            cost_cents: 8900, max_guests: 2,
        },
        weekly: EVERY_DAY.map((day) => ({day, ...ALL_DAY})),
        colors: [[52, 101, 164], [114, 159, 207]],
    },
    {
        listing: {
            name: 'Willow Glen Family Home',
            description: 'A three-bedroom house with a fenced backyard on a quiet tree-lined street.',
            amenities: 'Wi-Fi, kitchen, backyard, garage parking, crib',
            street_address: '1200 Lincoln Ave', city: 'San Jose', state: 'CA', zip_code: '95125',
            latitude: 37.304100, longitude: -121.895700,
            phone_number: '+1 (408) 555-0102', email: null,
            check_in_time: '16:00:00', check_out_time: '10:00:00',
            operating_hours_start: null, operating_hours_end: null,
            cost_cents: 18500, max_guests: 6,
        },
        // Weekday check-ins only, with a blocked afternoon on Wednesdays.
        weekly: [
            ...[1, 2, 3, 4, 5].map((day) => ({day, start_time: '09:00:00', end_time: '21:00:00'})),
            {day: 3, start_time: '12:00:00', end_time: '14:00:00', is_available: false},
        ],
        colors: [[78, 154, 6], [138, 226, 52]],
    },
    {
        listing: {
            name: 'Santa Cruz Beach Cottage',
            description: 'A cozy cottage two blocks from the boardwalk with ocean views from the deck.',
            amenities: 'Wi-Fi, deck, beach gear, outdoor shower',
            street_address: '400 Beach St', city: 'Santa Cruz', state: 'CA', zip_code: '95060',
            latitude: 36.963900, longitude: -122.018500,
            phone_number: '+1 (831) 555-0103', email: 'cottage@example.com',
            check_in_time: '15:00:00', check_out_time: '11:00:00',
            operating_hours_start: '09:00:00', operating_hours_end: '18:00:00',
            cost_cents: 26000, max_guests: 4,
        },
        weekly: EVERY_DAY.map((day) => ({day, ...ALL_DAY})),
        // Blocked for maintenance two weeks after seeding.
        overrides: [{offsetDays: 14, ...ALL_DAY, is_available: false}],
        colors: [[245, 121, 0], [252, 175, 62]],
    },
    {
        listing: {
            name: 'Lake Tahoe Ski Chalet',
            description: 'A spacious chalet ten minutes from Heavenly with a hot tub and fireplace.',
            amenities: 'Wi-Fi, hot tub, fireplace, ski storage, kitchen, parking',
            street_address: '3900 Pioneer Trail', city: 'South Lake Tahoe', state: 'CA', zip_code: '96150',
            latitude: 38.932400, longitude: -119.984300,
            phone_number: '+1 (530) 555-0104', email: 'chalet@example.com',
            check_in_time: '16:00:00', check_out_time: '10:00:00',
            operating_hours_start: '07:00:00', operating_hours_end: '22:00:00',
            cost_cents: 42000, max_guests: 10,
        },
        weekly: EVERY_DAY.map((day) => ({day, ...ALL_DAY})),
        colors: [[117, 80, 123], [173, 127, 168]],
    },
    {
        listing: {
            name: 'Mission District Studio',
            description: 'A compact studio near Dolores Park, awaiting admin approval.',
            amenities: 'Wi-Fi, kitchenette',
            street_address: '3200 18th St', city: 'San Francisco', state: 'CA', zip_code: '94110',
            latitude: 37.761800, longitude: -122.416000,
            phone_number: '+1 (415) 555-0105', email: null,
            check_in_time: '15:00:00', check_out_time: '11:00:00',
            operating_hours_start: null, operating_hours_end: null,
            cost_cents: 15000, max_guests: 2,
        },
        weekly: EVERY_DAY.map((day) => ({day, ...ALL_DAY})),
        approved: false,
        colors: [[204, 0, 0]],
    },
    {
        listing: {
            name: 'Retired Palo Alto Guesthouse',
            description: 'A guesthouse the host has removed from the platform.',
            amenities: 'Wi-Fi, parking',
            street_address: '250 University Ave', city: 'Palo Alto', state: 'CA', zip_code: '94301',
            latitude: 37.445300, longitude: -122.162000,
            phone_number: '+1 (650) 555-0106', email: null,
            check_in_time: '15:00:00', check_out_time: '11:00:00',
            operating_hours_start: null, operating_hours_end: null,
            cost_cents: 21000, max_guests: 3,
        },
        weekly: EVERY_DAY.map((day) => ({day, ...ALL_DAY})),
        deleted: true,
        colors: [[85, 87, 83]],
    },
];

/**
 * @param {import('knex').Knex} knex
 * @returns {Promise<void>}
 */
export async function up(knex) {
    await knex.transaction(async (transaction) => {
        const host = await transaction('app_user').where({email: HOST_EMAIL}).first('user_id');
        const customer = await transaction('app_user').where({email: CUSTOMER_EMAIL}).first('user_id');
        if (!host || !customer) {
            throw new Error('Seed users are missing. Run the seed_initial_users migration first.');
        }

        const listingIds = {};
        for (const {listing, weekly = [], overrides = [], colors, approved = true, deleted = false} of LISTINGS) {
            const [listingId] = await transaction('listing').insert({
                ...listing,
                host_id: host.user_id,
                approved_on: approved ? transaction.fn.now() : null,
                deleted_on: deleted ? transaction.fn.now() : null,
            });
            listingIds[listing.name] = listingId;

            const availability = [
                ...weekly.map(({day, is_available = true, ...window}) => ({
                    listing_id: listingId, schedule_type: 'weekly', day_of_week: day, is_available, ...window,
                })),
                ...overrides.map(({offsetDays, is_available = true, ...window}) => ({
                    listing_id: listingId, schedule_type: 'date_override', availability_date: dateFromToday(offsetDays),
                    is_available, ...window,
                })),
            ];
            if (availability.length) {
                await transaction('listing_availability').insert(availability);
            }

            await transaction('listing_photo').insert(colors.map((color, index) => ({
                listing_id: listingId,
                original_filename: `mock-photo-${index + 1}.png`,
                mime_type: 'image/png',
                photo_data: solidColorPng(color),
                display_order: index + 1,
            })));
        }

        await transaction('booking').insert([
            {
                listing_id: listingIds['Downtown San Jose Loft'], user_id: customer.user_id,
                check_in_date: dateFromToday(7), check_out_date: dateFromToday(10),
                number_of_guests: 2, cost_cents: 3 * 8900,
            },
            {
                listing_id: listingIds['Downtown San Jose Loft'], user_id: customer.user_id,
                check_in_date: dateFromToday(-20), check_out_date: dateFromToday(-18),
                number_of_guests: 1, cost_cents: 2 * 8900,
            },
            {
                listing_id: listingIds['Santa Cruz Beach Cottage'], user_id: customer.user_id,
                check_in_date: dateFromToday(3), check_out_date: dateFromToday(5),
                number_of_guests: 3, cost_cents: 2 * 26000, canceled_on: transaction.fn.now(),
            },
        ]);
    });
}

/**
 * @param {import('knex').Knex} knex
 * @returns {Promise<void>}
 */
export async function down(knex) {
    await knex.transaction(async (transaction) => {
        const host = await transaction('app_user').where({email: HOST_EMAIL}).first('user_id');
        if (!host) return;

        const listingIds = await transaction('listing')
            .where({host_id: host.user_id})
            .whereIn('name', LISTINGS.map(({listing}) => listing.name))
            .pluck('listing_id');
        if (!listingIds.length) return;

        // Bookings do not cascade, so they are removed before their listings.
        await transaction('booking').whereIn('listing_id', listingIds).del();
        await transaction('listing').whereIn('listing_id', listingIds).del();
    });
}

function dateFromToday(offsetDays) {
    const date = new Date();
    date.setUTCDate(date.getUTCDate() + offsetDays);
    return date.toISOString().slice(0, 10);
}

// Builds a small single-color PNG so mock listings have real image bytes without binary fixtures.
function solidColorPng([red, green, blue], size = 16) {
    const row = Buffer.concat([Buffer.from([0]), Buffer.from(Array(size).fill([red, green, blue]).flat())]);
    const header = Buffer.alloc(13);
    header.writeUInt32BE(size, 0);
    header.writeUInt32BE(size, 4);
    header.set([8, 2, 0, 0, 0], 8);

    return Buffer.concat([
        Buffer.from('89504e470d0a1a0a', 'hex'),
        pngChunk('IHDR', header),
        pngChunk('IDAT', deflateSync(Buffer.concat(Array(size).fill(row)))),
        pngChunk('IEND', Buffer.alloc(0)),
    ]);
}

function pngChunk(type, data) {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const typeAndData = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const checksum = Buffer.alloc(4);
    checksum.writeUInt32BE(crc32(typeAndData));
    return Buffer.concat([length, typeAndData, checksum]);
}
