import {auth} from './firebase.js';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001';

/**
 * Makes an HTTP request with the current Firebase user's Bearer token attached.
 * Waits for Firebase auth state initialization before retrieving the ID token.
 * @param {string} endpoint - The relative path or full URL.
 * @param {RequestInit} [options] - Fetch options.
 * @returns {Promise<Response>} The HTTP response.
 */
export async function apiFetch(endpoint, options = {}) {
    if (typeof auth.authStateReady === 'function') {
        await auth.authStateReady();
    }

    const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;
    const headers = new Headers(options.headers || {});

    if (token && !headers.has('Authorization')) {
        headers.set('Authorization', `Bearer ${token}`);
    }

    const url = endpoint.startsWith('http') ? endpoint : `${API_BASE_URL}${endpoint}`;

    return fetch(url, {
        ...options,
        headers,
    });
}
