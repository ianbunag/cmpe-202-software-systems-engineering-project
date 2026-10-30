import { Router } from 'express';
import knex from '../database.js';
import requireAuth from '../middlewares/auth.js';
import { buildAnalytics, getDateRange, parseAnalyticsQuery } from '../utils/admin-analytics.js';

const router = Router();

router.use(requireAuth(['admin']));

router.get('/example', (req, res) => {
  res.json({
    success: true,
    message: 'Welcome to the Admin API.',
    user: req.user,
  });
});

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
    return next(error);
  }
});

export default router;
