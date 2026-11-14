import {formatCents} from './rental-search.js';

export const DEFAULT_CENTER = {lat: 37.3382, lng: -121.8863}; // San Jose, CA
export const DEFAULT_ZOOM = 11;
export const MAX_AUTO_ZOOM = 14;

export function getValidCoordinates(rental) {
    const rawLat = rental?.address?.latitude;
    const rawLng = rental?.address?.longitude;
    const lat = typeof rawLat === 'number' ? rawLat : (rawLat !== null && rawLat !== '' ? Number(rawLat) : null);
    const lng = typeof rawLng === 'number' ? rawLng : (rawLng !== null && rawLng !== '' ? Number(rawLng) : null);
    if (typeof lat === 'number' && Number.isFinite(lat) && typeof lng === 'number' && Number.isFinite(lng)) {
        return {lat, lng};
    }
    return null;
}

export function createInfoWindowContent(rental) {
    const formattedPrice = formatCents(rental?.costCents ?? 0);
    const street = rental?.address?.streetAddress ? `${escapeHtml(rental.address.streetAddress)}, ` : '';
    const city = escapeHtml(rental?.address?.city || '');
    const state = rental?.address?.state ? `, ${escapeHtml(rental.address.state)}` : '';
    const zip = rental?.address?.zipCode ? ` ${escapeHtml(rental.address.zipCode)}` : '';

    return `
      <div style="font-family: inherit; font-size: 13px; max-width: 220px; padding: 4px; color: #222;">
        <div style="font-weight: 700; font-size: 14px; margin-bottom: 4px; line-height: 1.3;">
          ${escapeHtml(rental?.name || '')}
        </div>
        <div style="color: #666; margin-bottom: 6px; font-size: 12px;">
          ${street}${city}${state}${zip}
        </div>
        <div style="font-weight: 700; color: #111; font-size: 14px;">
          ${formattedPrice} <span style="font-weight: 400; color: #666; font-size: 12px;">/ night</span>
        </div>
      </div>
    `;
}

function escapeHtml(text) {
    return String(text ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}
