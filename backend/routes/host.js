import {Router} from 'express';
import multer from 'multer';
import knex from '../database.js';
import requireAuth from '../middlewares/auth.js';
import {createListing, findListing, findListingPhoto} from '../services/listings.js';
import {PHOTO_LIMITS, validateListingInput} from '../utils/listing-input.js';
import {sendNotFound} from '../utils/http-responses.js';

const PHOTO_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const isId = (value) => /^[1-9]\d{0,19}$/.test(value) && BigInt(value) <= 18446744073709551615n;

const uploadPhotos = multer({
    storage: multer.memoryStorage(),
    limits: {
        files: PHOTO_LIMITS.count,
        fileSize: PHOTO_LIMITS.size,
        fields: 1,
        fieldSize: 1024 * 1024,
        parts: PHOTO_LIMITS.count + 1,
    },
}).array('photos', PHOTO_LIMITS.count);

export function createHostRouter({
    database = knex, authenticate = requireAuth(['host']), listings = {findListing, findListingPhoto},
} = {}) {
    const router = Router();
    router.use(authenticate);

    router.get('/example', (req, res) => {
        res.json({success: true, message: 'Welcome to the Host API.', user: req.user});
    });

    router.get('/listings/:listingId', async (req, res, next) => {
        const {listingId} = req.params;
        if (!isId(listingId)) return sendNotFound(res, 'Listing not found.');
        try {
            const listing = await listings.findListing(database, listingId, req.user.userId);
            if (!listing) return sendNotFound(res, 'Listing not found.');
            res.set('Cache-Control', 'private, no-store');
            return res.json({success: true, listing});
        } catch {
            const error = new Error('The listing could not be loaded. Please try again.');
            error.status = 500;
            return next(error);
        }
    });

    router.get('/listings/:listingId/photos/:photoId', async (req, res, next) => {
        const {listingId, photoId} = req.params;
        if (!isId(listingId) || !isId(photoId)) return sendNotFound(res, 'Photo not found.');
        try {
            const photo = await listings.findListingPhoto(database, listingId, photoId);
            if (!photo || !PHOTO_TYPES.has(photo.mime_type)) return sendNotFound(res, 'Photo not found.');
            res.set({
                'Content-Type': photo.mime_type, 'Cache-Control': 'private, no-store',
                'X-Content-Type-Options': 'nosniff',
            });
            return res.send(photo.photo_data);
        } catch {
            const error = new Error('The photo could not be loaded.');
            error.status = 500;
            return next(error);
        }
    });

    router.post('/listings', (req, res, next) => {
        if (!req.is('multipart/form-data')) {
            return res.status(415).json({success: false, message: 'Send listing details and photos as multipart/form-data.'});
        }
        uploadPhotos(req, res, (error) => {
            if (!error) return next();
            const tooLarge = ['LIMIT_FILE_SIZE', 'LIMIT_FIELD_VALUE'].includes(error.code);
            const field = error.code === 'LIMIT_FIELD_VALUE' ? '_form' : 'photos';
            const message = tooLarge ? 'Photos must be at most 5 MB each and listing details at most 1 MB.' : 'Upload at most 10 photos in the photos field and one listing field.';
            return res.status(tooLarge ? 413 : 400).json({success: false, message, errors: {[field]: message}});
        });
    }, async (req, res, next) => {
        const input = validateListingInput(req.body?.listing, req.files);
        if (Object.keys(input.errors).length) {
            return res.status(400).json({success: false, message: 'Please correct the listing details.', errors: input.errors});
        }
        try {
            const listingId = await createListing(database, req.user.userId, input);
            return res.status(201).json({success: true, listingId});
        } catch (error) {
            // Do not expose database statements or uploaded data to the client.
            console.error('Listing creation failed:', error.code || error.name);
            const responseError = new Error('The listing could not be saved. Please try again.');
            responseError.status = 500;
            return next(responseError);
        }
    });

    return router;
}

export default createHostRouter();
