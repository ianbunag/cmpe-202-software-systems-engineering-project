import {readFile} from 'node:fs/promises';
import path from 'node:path';

const HOST_EMAIL = 'host.bayjbnb@ianbunag.dev';

const MIME_TYPES = {
    '.jpeg': 'image/jpeg',
    '.jpg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
};

const LISTING_ASSETS = {
    'Downtown San Jose Loft': [
        'house-exteriors/1.webp',
        'house-interiors/modern-1.webp',
        'house-interiors/modern-5.webp',
    ],
    'Willow Glen Family Home': [
        'house-exteriors/6.webp',
        'house-interiors/contemporary-1.webp',
        'house-interiors/contemporary-5.webp',
    ],
    'Santa Cruz Beach Cottage': [
        'house-exteriors/7.jpeg',
        'house-interiors/minimalist-2.webp',
        'house-interiors/minimalist-6.webp',
    ],
    'Lake Tahoe Ski Chalet': [
        'house-exteriors/11.webp',
        'house-interiors/contemporary-2.webp',
        'house-interiors/contemporary-8.webp',
    ],
    'Mission District Studio': [
        'house-exteriors/19.webp',
        'house-interiors/minimalist-1.webp',
    ],
    'Retired Palo Alto Guesthouse': [
        'house-exteriors/14.webp',
        'house-interiors/minimalist-7.webp',
    ],
};

/**
 * @param {import('knex').Knex} knex
 * @returns {Promise<void>}
 */
export async function up(knex) {
    await knex.transaction(async (transaction) => {
        const listings = await findSeededListings(transaction);
        for (const {listing_id: listingId, name} of listings) {
            const files = LISTING_ASSETS[name];
            await transaction.raw('DELETE FROM listing_photo WHERE listing_id = ?', [listingId]);

            for (const [index, relativePath] of files.entries()) {
                const assetUrl = new URL(`./assets/${relativePath}`, import.meta.url);
                const extension = path.extname(relativePath).toLowerCase();
                const mimeType = MIME_TYPES[extension];
                if (!mimeType) {
                    throw new Error(`Unsupported image extension for ${relativePath}`);
                }

                const photoData = await readFile(assetUrl);
                await transaction.raw(
                    `INSERT INTO listing_photo
                        (listing_id, original_filename, mime_type, photo_data, display_order)
                     VALUES (?, ?, ?, ?, ?)`,
                    [listingId, path.basename(relativePath), mimeType, photoData, index + 1],
                );
            }
        }
    });
}

/**
 * @param {import('knex').Knex} knex
 * @returns {Promise<void>}
 */
// eslint-disable-next-line no-unused-vars
export async function down(knex) {
    // Intentionally a no-op: keep updated mock listing photos on rollback.
}

async function findSeededListings(transaction) {
    const [hostRows] = await transaction.raw(
        'SELECT user_id FROM app_user WHERE email = ? LIMIT 1',
        [HOST_EMAIL],
    );
    const host = hostRows[0];
    if (!host) return [];

    const names = Object.keys(LISTING_ASSETS);
    const placeholders = names.map(() => '?').join(', ');
    const [listingRows] = await transaction.raw(
        `SELECT listing_id, name FROM listing WHERE host_id = ? AND name IN (${placeholders})`,
        [host.user_id, ...names],
    );
    return listingRows;
}
