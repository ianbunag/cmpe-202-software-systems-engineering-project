import { Router } from 'express';
import knex from '../database.js';
import requireAuth from '../middlewares/auth.js';
import { findListingPhoto, findPendingListings, parseListingId, reviewListing } from '../services/approvals.js';
import { findAllListings, removeListing } from '../services/management.js';
import { sendNotFound } from '../utils/http-responses.js';
import { buildAnalytics, getDateRange, parseAnalyticsQuery } from '../utils/admin-analytics.js';

const PHOTO_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const REVIEW_MESSAGES = { approve: 'Listing approved.', reject: 'Listing rejected.' };
const MAX_BIGINT_UNSIGNED = 18446744073709551615n;

function parsePositiveId(value) {
  const id = parseListingId(value);
  return id && BigInt(id) <= MAX_BIGINT_UNSIGNED ? id : null;
}

// Database errors can contain SQL text, so clients only ever see a generic message.
function publicError(message) {
  const error = new Error(message);
  error.status = 500;
  return error;
}

function logFailure(label, error) {
  console.error(`${label} failed:`, error.code || error.name);
}

// The database's own calendar date, so every number in one response shares a single "today".
async function getDatabaseToday() {
  const [rows] = await knex.raw("SELECT DATE_FORMAT(CURDATE(), '%Y-%m-%d') AS today");
  return rows[0].today;
}

function applyListingFilters(query, { zipCode, hostId }) {
  if (zipCode) query.whereRaw('LEFT(listing.zip_code, 5) = ?', [zipCode]);
  if (hostId) query.where('listing.host_id', hostId);
  return query;
}

export function createAdminRouter({
  database = knex,
  authenticate = requireAuth(['admin']),
  management = { findAllListings, removeListing },
} = {}) {
  const router = Router();
  router.use(authenticate);

  router.get('/example', (req, res) => {
    res.json({
      success: true,
      message: 'Welcome to the Admin API.',
      user: req.user,
    });
  });

  router.get('/analytics', async (req, res, next) => {
    const parsed = parseAnalyticsQuery(req.query);
    if (parsed.error) {
      return res.status(400).json({ success: false, message: parsed.error });
    }

    const { days, zipCode, hostId } = parsed.value;

    try {
      const today = await getDatabaseToday();
      const range = getDateRange(today, days);

      const [listings, bookings, hosts] = await Promise.all([
        applyListingFilters(
          knex('listing')
            .join('app_user', 'app_user.user_id', 'listing.host_id')
            .select(
              'listing.listing_id',
              'listing.name',
              'listing.host_id',
              'app_user.name as host_name',
              knex.raw('LEFT(listing.zip_code, 5) AS zip_code'),
              'listing.approved_on',
              'listing.deleted_on',
              'listing.updated_at',
            )
            .orderBy(['listing.name', 'listing.listing_id']),
          { zipCode, hostId },
        ),
        applyListingFilters(
          knex('booking')
            .join('listing', 'listing.listing_id', 'booking.listing_id')
            .select(
              'booking.listing_id',
              knex.raw("DATE_FORMAT(booking.check_in_date, '%Y-%m-%d') AS check_in_date"),
              knex.raw("DATE_FORMAT(booking.check_out_date, '%Y-%m-%d') AS check_out_date"),
              knex.raw("DATE_FORMAT(booking.canceled_on, '%Y-%m-%d') AS canceled_on"),
            )
            .where('booking.check_in_date', '<=', range.to)
            .where('booking.check_out_date', '>', range.from),
          { zipCode, hostId },
        ),
        knex('app_user')
          .select('user_id as host_id', 'name', 'email')
          .whereExists(function hasListing() {
            this.select(knex.raw('1')).from('listing').whereRaw('listing.host_id = app_user.user_id');
          })
          .orderBy(['name', 'user_id']),
      ]);

      return res.json({
        success: true,
        ...buildAnalytics({ today, days, zipCode, hostId, listings, bookings, hosts }),
      });
    } catch (error) {
      logFailure('Admin analytics', error);
      return next(publicError('Analytics could not be loaded. Please try again.'));
    }
  });

  router.get('/approvals', async (req, res, next) => {
    try {
      return res.json({ success: true, listings: await findPendingListings(knex) });
    } catch (error) {
      logFailure('Pending listings lookup', error);
      return next(publicError('Pending listings could not be loaded. Please try again.'));
    }
  });

  for (const [decision, message] of Object.entries(REVIEW_MESSAGES)) {
    router.post(`/approvals/:listingId/${decision}`, async (req, res, next) => {
      const listingId = parseListingId(req.params.listingId);
      if (!listingId) return sendNotFound(res, 'Listing not found.');

      try {
        const outcome = await reviewListing(knex, listingId, decision);
        if (outcome === 'not-found') return sendNotFound(res, 'Listing not found.');
        if (outcome === 'already-reviewed') {
          return res.status(409).json({ success: false, message: 'This listing has already been reviewed.' });
        }
        return res.json({ success: true, message, listing_id: listingId });
      } catch (error) {
        logFailure(`Listing ${decision}`, error);
        return next(publicError('The listing could not be updated. Please try again.'));
      }
    });
  }

  router.get('/listings', async (req, res, next) => {
    try {
      return res.json({ success: true, listings: await management.findAllListings(database) });
    } catch (error) {
      logFailure('All listings lookup', error);
      return next(publicError('Listings could not be loaded. Please try again.'));
    }
  });

  router.delete('/listings/:listingId', async (req, res, next) => {
    const listingId = parsePositiveId(req.params.listingId);
    if (!listingId) return sendNotFound(res, 'Listing not found.');

    try {
      const outcome = await management.removeListing(database, listingId);
      if (outcome === 'not-found') return sendNotFound(res, 'Listing not found.');
      if (outcome === 'already-removed') {
        return res.status(409).json({ success: false, message: 'This listing has already been removed.' });
      }
      return res.json({ success: true, message: 'Listing removed.', listing_id: listingId });
    } catch (error) {
      logFailure('Admin listing removal', error);
      return next(publicError('The listing could not be removed. Please try again.'));
    }
  });

  router.get('/listings/:listingId/photos/:photoId', async (req, res, next) => {
    const listingId = parsePositiveId(req.params.listingId);
    const photoId = parsePositiveId(req.params.photoId);
    if (!listingId || !photoId) return sendNotFound(res, 'Photo not found.');

    try {
      const photo = await findListingPhoto(database, listingId, photoId);
      if (!photo || !PHOTO_TYPES.has(photo.mime_type)) return sendNotFound(res, 'Photo not found.');
      res.set({
        'Content-Type': photo.mime_type,
        'Cache-Control': 'private, max-age=3600',
        'X-Content-Type-Options': 'nosniff',
      });
      return res.send(photo.photo_data);
    } catch (error) {
      logFailure('Admin photo lookup', error);
      return next(publicError('The photo could not be loaded.'));
    }
  });

  return router;
}

export default createAdminRouter();
