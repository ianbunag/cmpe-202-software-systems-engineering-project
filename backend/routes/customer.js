import {Router} from 'express';
import knex from '../database.js';
import requireAuth from '../middlewares/auth.js';
import {findRental, findRentalPhoto, searchRentals} from '../services/rentals.js';
import {sendNotFound} from '../utils/http-responses.js';
import {validateRentalSearch, validateRentalStay} from '../utils/rental-search-input.js';

const ID_PATTERN = /^[1-9]\d{0,19}$/;
const PHOTO_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export function createCustomerRouter({
    database = knex,
    authenticate = requireAuth(['customer']),
    rentals = {searchRentals, findRental, findRentalPhoto},
    today = () => new Date(),
} = {}) {
    const router = Router();
    router.use(authenticate);

    router.get('/example', (req, res) => {
        res.json({success: true, message: 'Welcome to the Customer API.', user: req.user});
    });

    router.get('/rentals', async (req, res, next) => {
        const {search, errors} = validateRentalSearch(req.query, today());
        if (Object.keys(errors).length) {
            return res.status(400).json({success: false, message: 'Please correct the search details.', errors});
        }
        try {
            const results = await rentals.searchRentals(database, search);
            return res.json({success: true, search, rentals: results});
        } catch (error) {
            // Do not expose database statements to the client.
            console.error('Rental search failed:', error.code || error.name);
            return next(publicError('Rentals could not be searched. Please try again.'));
        }
    });

    router.get('/rentals/:listingId', async (req, res, next) => {
        const {listingId} = req.params;
        if (!ID_PATTERN.test(listingId)) return sendNotFound(res, 'Rental not found.');
        const {stay, errors} = validateRentalStay(req.query, today());
        if (Object.keys(errors).length) {
            return res.status(400).json({success: false, message: 'Please correct the search details.', errors});
        }
        try {
            const rental = await rentals.findRental(database, listingId, stay);
            if (!rental) return sendNotFound(res, 'Rental not found.');
            return res.json({success: true, stay, rental});
        } catch (error) {
            console.error('Rental lookup failed:', error.code || error.name);
            return next(publicError('The rental could not be loaded. Please try again.'));
        }
    });

    router.get('/rentals/:listingId/photos/:photoId', async (req, res, next) => {
        const {listingId, photoId} = req.params;
        if (!ID_PATTERN.test(listingId) || !ID_PATTERN.test(photoId)) return sendNotFound(res, 'Photo not found.');
        try {
            const photo = await rentals.findRentalPhoto(database, listingId, photoId);
            if (!photo || !PHOTO_TYPES.has(photo.mime_type)) return sendNotFound(res, 'Photo not found.');
            res.set({
                'Content-Type': photo.mime_type,
                'Cache-Control': 'private, max-age=3600',
                'X-Content-Type-Options': 'nosniff',
            });
            return res.send(photo.photo_data);
        } catch (error) {
            console.error('Rental photo lookup failed:', error.code || error.name);
            return next(publicError('The photo could not be loaded.'));
        }
    });

    return router;
}

export default createCustomerRouter();

function publicError(message) {
    const error = new Error(message);
    error.status = 500;
    return error;
}
