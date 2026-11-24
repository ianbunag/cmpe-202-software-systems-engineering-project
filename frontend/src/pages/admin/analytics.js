export const PERIOD_OPTIONS = [30, 60, 90];
export const DEFAULT_PERIOD = 30;
// Below this many stays a cancellation percentage says too little to show.
export const MIN_STAYS_FOR_RATE = 3;

export const ZIP_FILTER_ERROR = 'Enter a 5-digit ZIP code.';

// An empty value means "no ZIP filter"; otherwise exactly five digits.
export function isZipFilterValue(value) {
    return value === '' || /^\d{5}$/.test(value);
}

export function zipFilterError(value) {
    return isZipFilterValue(value) ? '' : ZIP_FILTER_ERROR;
}

export function buildAnalyticsPath({days = DEFAULT_PERIOD, zipCode = '', hostId = ''} = {}) {
    const params = new URLSearchParams({days: String(days)});
    if (zipCode) params.set('zip_code', zipCode);
    if (hostId) params.set('host_id', String(hostId));
    return `/admin/analytics?${params}`;
}

const TEXT_KEYS = ['name', 'host_name', 'zip_code', 'status'];
const NUMBER_KEYS = ['occupied_nights', 'reserved_nights'];

export const SORT_KEYS = [...TEXT_KEYS, ...NUMBER_KEYS, 'last_activity', 'cancellations'];
export const DEFAULT_SORT = {key: 'last_activity', direction: 'desc'};

function compareByKey(a, b, key) {
    if (TEXT_KEYS.includes(key)) return a[key].localeCompare(b[key]);
    if (NUMBER_KEYS.includes(key)) return a[key] - b[key];
    if (key === 'last_activity') return Date.parse(a.last_activity) - Date.parse(b.last_activity);
    if (key === 'cancellations') {
        // Count first, then rate; listings without any stays rank lowest.
        return (a.stay_cancellations - b.stay_cancellations)
            || ((a.cancellation_rate ?? -1) - (b.cancellation_rate ?? -1));
    }
    return 0;
}

// Returns a sorted copy; ties fall back to name, then listing id, so the order is stable.
export function sortListings(listings, key, direction = 'asc') {
    const sign = direction === 'desc' ? -1 : 1;
    return [...listings].sort((a, b) =>
        (compareByKey(a, b, key) * sign)
        || a.name.localeCompare(b.name)
        || (a.listing_id - b.listing_id));
}

export function formatCancellations({stays, stay_cancellations: cancellations, cancellation_rate: rate}) {
    if (!stays) return {count: null, detail: 'No stays', muted: true};
    if (!cancellations) return {count: null, detail: `0 of ${stays} stays`, muted: true};

    const suffix = stays < MIN_STAYS_FOR_RATE
        ? ' (few stays)'
        : ` · ${Math.round(rate * 100)}%`;
    return {count: cancellations, detail: `of ${stays} stays${suffix}`, muted: false};
}

// Dates arrive as YYYY-MM-DD strings; format them in UTC so the browser's time zone cannot shift them.
function formatDate(date, options) {
    return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', {...options, timeZone: 'UTC'});
}

// last_activity is a full timestamp, so it is shown in the viewer's own time zone.
export function formatLastActivity(timestamp, timeZone) {
    return new Date(timestamp).toLocaleString('en-US', {
        month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone,
    });
}

export function formatDateRange({start, end}) {
    const sameYear = start.slice(0, 4) === end.slice(0, 4);
    const from = formatDate(start, sameYear ? {month: 'short', day: 'numeric'} : {month: 'short', day: 'numeric', year: 'numeric'});
    const to = formatDate(end, {month: 'short', day: 'numeric', year: 'numeric'});
    return `${from} – ${to}`;
}

export function describeScope({zip_code: zipCode, host_id: hostId, hosts = []}) {
    const host = hostId === null || hostId === undefined
        ? null
        : hosts.find((candidate) => candidate.host_id === hostId);
    const parts = [];
    if (zipCode) parts.push(`in ${zipCode}`);
    if (hostId !== null && hostId !== undefined) parts.push(`for ${host ? host.name : `host ${hostId}`}`);
    return parts.length ? `Showing listings ${parts.join(' ')}` : 'Showing all listings';
}
