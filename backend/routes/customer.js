import {Router} from 'express';
import knex from '../database.js';
import requireAuth from '../middlewares/auth.js';
import {
    BOOK_OUTCOMES, CANCEL_OUTCOMES, REVIEW_OUTCOMES, cancelBooking, createBooking, listBookings, reviewBooking,
} from '../services/bookings.js';
import {findRental, findRentalPhoto, searchRentals} from '../services/rentals.js';
import {validateBookingRequest} from '../utils/booking-input.js';
import {sendNotFound} from '../utils/http-responses.js';
import {validateReviewRequest} from '../utils/review-input.js';
import {formatDate, validateRentalSearch, validateRentalStay} from '../utils/rental-search-input.js';

const ID_PATTERN = /^[1-9]\d{0,19}$/;
const PHOTO_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
// The 409 messages say a stay is unavailable without revealing who holds the conflicting booking.
const BOOK_CONFLICTS = {
    [BOOK_OUTCOMES.tooManyGuests]: 'This home cannot host that many guests.',
    [BOOK_OUTCOMES.datesTaken]: 'These dates are no longer available. Choose different dates.',
    [BOOK_OUTCOMES.scheduleClosed]: 'The host is not accepting check-ins for these dates or this time.',
};
const REVIEW_CONFLICTS = {
    [REVIEW_OUTCOMES.alreadyReviewed]: 'You have already reviewed this stay.',
    [REVIEW_OUTCOMES.notEligible]: 'Only completed stays at rentals that are still listed can be reviewed.',
};

export function createCustomerRouter({
    database = knex,
    authenticate = requireAuth(['customer']),
    rentals = {searchRentals, findRental, findRentalPhoto},
    bookings = {listBookings, cancelBooking, createBooking, reviewBooking},
    today = () => new Date(),
} = {}) {
    const router = Router();
    router.use(authenticate);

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

    router.get('/bookings', async (req, res, next) => {
        res.set('Cache-Control', 'private, no-store');
        try {
            const results = await bookings.listBookings(database, req.user.userId, utcToday(today()));
            return res.json({success: true, bookings: results});
        } catch (error) {
            console.error('Booking list failed:', error.code || error.name);
            return next(publicError('Your bookings could not be loaded. Please try again.'));
        }
    });

    router.post('/bookings', async (req, res, next) => {
        res.set('Cache-Control', 'private, no-store');
        if (!req.user?.userId) return sendNotFound(res, 'Rental not found.');
        const {stay, errors} = validateBookingRequest(req.body, today());
        if (!stay) return res.status(400).json({success: false, message: 'Please correct the booking details.', errors});
        try {
            const {outcome, booking} = await bookings.createBooking(database, req.user.userId, stay, utcToday(today()));
            if (outcome === BOOK_OUTCOMES.notFound) return sendNotFound(res, 'Rental not found.');
            if (BOOK_CONFLICTS[outcome]) return res.status(409).json({success: false, message: BOOK_CONFLICTS[outcome]});
            return res.status(201).json({success: true, booking});
        } catch (error) {
            console.error('Booking creation failed:', error.code || error.name);
            return next(publicError('The booking could not be created. Please try again.'));
        }
    });

    // Missing, malformed, and other customers' bookings share one 404 so IDs cannot be probed.
    router.patch('/bookings/:bookingId', async (req, res, next) => {
        res.set('Cache-Control', 'private, no-store');
        const {bookingId} = req.params;
        if (!ID_PATTERN.test(bookingId) || !req.user?.userId) return sendNotFound(res, 'Booking not found.');
        if (!isCancelRequest(req.body)) {
            return res.status(400).json({success: false, message: 'Only cancellation is supported. Send {"canceled": true}.'});
        }
        try {
            const {outcome, booking} = await bookings.cancelBooking(database, req.user.userId, bookingId, utcToday(today()));
            if (outcome === CANCEL_OUTCOMES.notFound) return sendNotFound(res, 'Booking not found.');
            if (outcome === CANCEL_OUTCOMES.alreadyCanceled) {
                return res.status(409).json({success: false, message: 'This booking has already been canceled.', booking});
            }
            if (outcome === CANCEL_OUTCOMES.notActive) {
                return res.status(409).json({
                    success: false,
                    message: 'Only upcoming bookings can be canceled. This stay has already started or ended.',
                    booking,
                });
            }
            return res.json({success: true, booking});
        } catch (error) {
            console.error('Booking cancellation failed:', error.code || error.name);
            return next(publicError('The booking could not be canceled. Please try again.'));
        }
    });

    // Like cancellation, other customers' bookings share the 404 so IDs cannot be probed.
    router.post('/bookings/:bookingId/review', async (req, res, next) => {
        res.set('Cache-Control', 'private, no-store');
        const {bookingId} = req.params;
        if (!ID_PATTERN.test(bookingId) || !req.user?.userId) return sendNotFound(res, 'Booking not found.');
        const {review, errors} = validateReviewRequest(req.body);
        if (!review) return res.status(400).json({success: false, message: 'Please correct the review details.', errors});
        try {
            const {outcome, booking} = await bookings.reviewBooking(database, req.user.userId, bookingId, review, utcToday(today()));
            if (outcome === REVIEW_OUTCOMES.notFound) return sendNotFound(res, 'Booking not found.');
            if (REVIEW_CONFLICTS[outcome]) return res.status(409).json({success: false, message: REVIEW_CONFLICTS[outcome], booking});
            return res.status(201).json({success: true, booking});
        } catch (error) {
            console.error('Review creation failed:', error.code || error.name);
            return next(publicError('The review could not be saved. Please try again.'));
        }
    });

    return router;
}

export default createCustomerRouter();

function isCancelRequest(body) {
    return body !== null && typeof body === 'object' && !Array.isArray(body)
        && Object.keys(body).length === 1 && body.canceled === true;
}

function utcToday(date) {
    return formatDate(date.getTime());
}

function publicError(message) {
    const error = new Error(message);
    error.status = 500;
    return error;
}
