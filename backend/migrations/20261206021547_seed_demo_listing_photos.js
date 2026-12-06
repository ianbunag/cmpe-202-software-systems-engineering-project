import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {findDemoListings} from '../utils/demo-seed-helpers.js';

const LISTING_PHOTO_ASSETS = new Map([
    ['Sea Cliff Terrace Residence', [
        'house-exteriors/2.jpeg',
        'house-interiors/contemporary-3.webp',
        'house-interiors/contemporary-4.webp',
        'house-interiors/contemporary-6.webp',
        'house-interiors/modern-2.webp',
        'house-interiors/modern-3.webp',
    ]],
    ['Naglee Park Craftsman Suite', [
        'house-exteriors/3.webp',
        'house-interiors/contemporary-7.webp',
        'house-interiors/minimalist-3.webp',
    ]],
    ['Harmon Avenue Resort Penthouse', [
        'house-exteriors/4.webp',
        'house-interiors/modern-4.jpeg',
        'house-interiors/modern-6.webp',
        'house-interiors/modern-7.jpeg',
    ]],
    ['Bungalow Heaven Garden House', [
        'house-exteriors/5.webp',
        'house-interiors/contemporary-9.webp',
        'house-interiors/minimalist-4.webp',
    ]],
    ['Shoreline Park Executive Home', [
        'house-exteriors/8.webp',
        'house-interiors/modern-8.webp',
        'house-interiors/modern-9.webp',
    ]],
    ['Santa Clara University Manor', [
        'house-exteriors/9.webp',
        'house-interiors/contemporary-10.webp',
        'house-interiors/minimalist-5.webp',
    ]],
    ['Eleventh Street Sunlit Studio', [
        'house-exteriors/10.webp',
    ]],
    ['Outer Richmond Surf Retreat', [
        'house-exteriors/12.webp',
        'house-interiors/minimalist-8.webp',
        'house-interiors/minimalist-9.webp',
    ]],
    ['Catalina Avenue Pasadena Estate', [
        'house-exteriors/13.webp',
        'house-interiors/modern-10.webp',
        'house-interiors/contemporary-1.webp',
        'house-interiors/contemporary-2.webp',
    ]],
    ['Athens Street Desert Oasis', [
        'house-exteriors/15.webp',
        'house-interiors/minimalist-10.webp',
        'house-interiors/modern-1.webp',
    ]],
    ['Mountain View Spring Cottage', [
        'house-exteriors/16.webp',
        'house-interiors/minimalist-1.webp',
    ]],
    ['Golden Gate Parkside Flat', [
        'house-exteriors/17.webp',
        'house-interiors/contemporary-5.webp',
        'house-interiors/modern-5.webp',
    ]],
    ['Cabrillo Avenue Adobe Villa', [
        'house-exteriors/18.webp',
        'house-interiors/contemporary-8.webp',
        'house-interiors/minimalist-2.webp',
    ]],
    ['William Street Garden Bungalow', [
        'house-exteriors/20.webp',
        'house-interiors/minimalist-6.webp',
    ]],
    ['South 12th Victorian Flat', [
        'house-exteriors/21.webp',
        'house-interiors/contemporary-3.webp',
        'house-interiors/minimalist-7.webp',
    ]],
    ['Spartan Campus Modern Duplex', [
        'house-exteriors/22.webp',
        'house-interiors/modern-2.webp',
        'house-interiors/modern-6.webp',
    ]],
    ['SJSU Corridor Brick Townhome', [
        'house-exteriors/23.webp',
        'house-interiors/modern-3.webp',
        'house-interiors/contemporary-4.webp',
    ]],
    // Intentionally empty to exercise the "No photos yet" UI fallback on an active listing.
    ['Tenth Street Heritage Cottage', []],
    ['Ninth Street Arts Residence', [
        'house-exteriors/24.webp',
        'house-interiors/contemporary-6.webp',
        'house-interiors/minimalist-3.webp',
    ]],
    ['Eighth Street Quiet Retreat', [
        'house-exteriors/1.webp',
        'house-interiors/minimalist-4.webp',
    ]],
    ['Villa Street Sunny Casita', [
        'house-exteriors/6.webp',
        'house-interiors/contemporary-7.webp',
    ]],
    ['Koval Lane Strip View Suite', [
        'house-exteriors/7.jpeg',
        'house-interiors/modern-4.jpeg',
    ]],
    ['Stardust Court Cul-de-Sac Home', [
        'house-exteriors/11.webp',
        'house-interiors/contemporary-9.webp',
    ]],
    ['Downtown San Jose Courtyard Villa', [
        'house-exteriors/14.webp',
        'house-interiors/modern-8.webp',
    ]],
    ['Sierra Vista Tech Loft', [
        'house-exteriors/19.webp',
        'house-interiors/minimalist-5.webp',
    ]],
]);

function detectImageMimeType(buffer) {
    if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) return 'image/png';
    if (buffer.length >= 3 && buffer.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex'))) return 'image/jpeg';
    if (buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
    return null;
}

/**
 * @param {import('knex').Knex} knex
 * @returns {Promise<void>}
 */
export async function up(knex) {
    await knex.transaction(async (transaction) => {
        const listings = await findDemoListings(transaction);
        const listingIds = listings.map(({listing_id}) => listing_id);
        if (!listingIds.length) return;

        await transaction('listing_photo').whereIn('listing_id', listingIds).del();

        for (const {listing_id: listingId, name} of listings) {
            const files = LISTING_PHOTO_ASSETS.get(name) ?? [];
            for (const [index, relativePath] of files.entries()) {
                const assetUrl = new URL(`./assets/${relativePath}`, import.meta.url);
                const photoData = await readFile(assetUrl);
                const mimeType = detectImageMimeType(photoData);
                if (!mimeType) {
                    throw new Error(`Unsupported or corrupt image file: ${relativePath}`);
                }

                await transaction('listing_photo').insert({
                    listing_id: listingId,
                    original_filename: path.basename(relativePath),
                    mime_type: mimeType,
                    photo_data: photoData,
                    display_order: index + 1,
                });
            }
        }
    });
}

/**
 * @param {import('knex').Knex} knex
 * @returns {Promise<void>}
 */
export async function down(knex) {
    await knex.transaction(async (transaction) => {
        const listings = await findDemoListings(transaction);
        const listingIds = listings.map(({listing_id}) => listing_id);
        if (!listingIds.length) return;

        await transaction('listing_photo').whereIn('listing_id', listingIds).del();
    });
}
