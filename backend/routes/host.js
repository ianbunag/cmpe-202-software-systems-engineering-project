import {Router} from 'express';
import multer from 'multer';
import knex from '../database.js';
import requireAuth from '../middlewares/auth.js';
import {createListing, deleteListing, findListing, findListingPhoto, getListingForEdit, updateListing} from '../services/listings.js';
import {PHOTO_LIMITS, validateListingInput} from '../utils/listing-input.js';
import {sendNotFound} from '../utils/http-responses.js';
import {getHostAnalytics, getHostBookings, listOwnedListings} from '../services/host-dashboard.js';
import {parseHostAnalyticsQuery} from '../utils/host-analytics.js';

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

function receiveListingUpload(req, res, next) {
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
}

function editFailure(error, res, next) {
    if ([403, 404].includes(error.status)) return res.status(error.status).json({success: false, message: error.message, code: error.code});
    const publicError = new Error('The listing could not be saved or loaded. Please try again.');
    publicError.status = 500;
    return next(publicError);
}

function authenticateHost(req, res, next) {
    // The delete contract uses 403 for all failures, including expired sessions.
    return requireAuth(['host'], {unauthorizedStatus: req.method === 'DELETE' ? 403 : 401})(req, res, next);
}

export function createHostRouter({
    database = knex, authenticate = authenticateHost, listings = {findListing, findListingPhoto},
    edits = {getListingForEdit, updateListing},
    dashboard = {getHostAnalytics, getHostBookings, listOwnedListings}, today = () => new Date().toISOString().slice(0, 10),
} = {}) {
    const router = Router();
    router.use(authenticate);

    // Directory/analytics ownership always comes from the verified session.
    router.get('/listings', async (req, res, next) => {
        res.set('Cache-Control', 'private, no-store');
        if (Object.keys(req.query).length) return res.status(400).json({success: false, message: 'Listing filters are not supported.'});
        try {
            const listings = await dashboard.listOwnedListings(database, req.user.userId);
            return res.json({success: true, listings});
        } catch {
            return next(Object.assign(new Error('Your listings could not be loaded. Please try again.'), {status: 500}));
        }
    });

    for (const [path, read, field] of [
        ['/analytics', dashboard.getHostAnalytics, 'analytics'],
        ['/bookings', dashboard.getHostBookings, 'bookings'],
    ]) {
        router.get(path, async (req, res, next) => {
            res.set('Cache-Control', 'private, no-store');
            const parsed = parseHostAnalyticsQuery(req.query);
            if (parsed.error) return res.status(400).json({success: false, message: parsed.error});
            try {
                const asOf = today();
                const data = await read(database, req.user.userId, {...parsed.value, today: asOf});
                return res.json({success: true, as_of: asOf, [field]: data});
            } catch {
                return next(Object.assign(new Error('Host dashboard data could not be loaded. Please try again.'), {status: 500}));
            }
        });
    }

    router.get('/example', (req, res) => {
        res.json({success: true, message: 'Welcome to the Host API.', user: req.user});
    });

    router.delete('/listings/:listingId', async (req, res) => {
        res.set('Cache-Control', 'private, no-store');
        try {
            if (!isId(req.params.listingId)) throw new Error('Invalid listing ID.');
            await deleteListing(database, req.params.listingId, req.user.userId);
            return res.status(204).end();
        } catch {
            // Invalid IDs, non-owners, removed/missing rows, and storage failures
            // all follow the requested 403 contract without exposing SQL details.
            return res.status(403).json({success: false, message: 'Listing deletion is forbidden.'});
        }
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

    router.get('/listings/:listingId/edit', async (req, res, next) => {
        const {listingId} = req.params;
        if (!isId(listingId)) return sendNotFound(res, 'Listing not found.');
        try {
            const input = await edits.getListingForEdit(database, listingId, req.user.userId);
            res.set('Cache-Control', 'private, no-store');
            return res.json({success: true, ...input});
        } catch (error) {
            return editFailure(error, res, next);
        }
    });

    router.put('/listings/:listingId', async (req, res, next) => {
        if (!isId(req.params.listingId)) return sendNotFound(res, 'Listing not found.');
        try {
            // Reject non-owners before buffering files; check again in the transaction.
            await edits.getListingForEdit(database, req.params.listingId, req.user.userId);
            return next();
        } catch (error) {
            return editFailure(error, res, next);
        }
    }, receiveListingUpload, async (req, res, next) => {
        const input = validateListingInput(req.body?.listing, req.files);
        if (Object.keys(input.errors).length) {
            return res.status(400).json({success: false, message: 'Please correct the listing details.', errors: input.errors});
        }
        try {
            const listingId = await edits.updateListing(database, req.params.listingId, req.user.userId, input);
            return res.json({success: true, listingId});
        } catch (error) {
            return editFailure(error, res, next);
        }
    });

    router.post('/listings', receiveListingUpload, async (req, res, next) => {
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
