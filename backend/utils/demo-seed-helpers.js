import {
    DEMO_LISTINGS,
    EXISTING_DEMO_CUSTOMER_EMAIL,
    EXISTING_DEMO_HOST_EMAIL,
    demoEmailsByRole,
} from './demo-seed-data.js';

const DAY_MS = 24 * 60 * 60 * 1000;

export const DEMO_HOST_SCOPE_EMAILS = [
    EXISTING_DEMO_HOST_EMAIL,
    ...demoEmailsByRole('host'),
];

export const DEMO_CUSTOMER_SCOPE_EMAILS = [
    EXISTING_DEMO_CUSTOMER_EMAIL,
    ...demoEmailsByRole('customer'),
];

export function dateFromToday(offsetDays, now = new Date()) {
    const utcMidnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    return new Date(utcMidnight + offsetDays * DAY_MS).toISOString().slice(0, 10);
}

// Midday UTC avoids calendar-date drift across local MySQL vs UTC server sessions.
export function timestampFromToday(offsetDays, hour = 12, now = new Date()) {
    const hh = String(hour).padStart(2, '0');
    return `${dateFromToday(offsetDays, now)} ${hh}:00:00`;
}

export async function findUsersByEmail(transaction, emails) {
    const rows = await transaction('app_user')
        .whereIn('email', emails)
        .select('user_id', 'email', 'user_type');
    return new Map(rows.map((row) => [row.email, row]));
}

export async function findDemoListings(transaction) {
    return transaction('listing')
        .join('app_user', 'app_user.user_id', 'listing.host_id')
        .whereIn('app_user.email', DEMO_HOST_SCOPE_EMAILS)
        .whereIn('listing.name', [...DEMO_LISTINGS.keys()])
        .select(
            'listing.listing_id',
            'listing.name',
            'listing.host_id',
            'listing.cost_cents',
            'listing.max_guests',
            'listing.approved_on',
            'listing.deleted_on',
            'listing.operating_hours_start',
            'listing.operating_hours_end',
            'app_user.email as host_email',
        );
}
