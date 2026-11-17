import crypto from 'crypto';

const CERTS_URL = 'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let cachedCerts = null;
let cacheExpiresAt = 0;

/**
 * Verifies a Firebase ID token from an Express request using Google public certificates.
 * @param {import('express').Request} req - The Express request object containing the token.
 * @param {string} projectId - The target Firebase project ID.
 * @returns {Promise<{ uid: string, email: string, name?: string }>} The verified token payload.
 */
export async function verifyFirebaseToken(req, projectId = process.env.FIREBASE_PROJECT_ID) {
    const token = req?.headers?.authorization?.replace(/^Bearer\s+/i, '') || req?.body?.idToken;

    if (!token || typeof token !== 'string') {
        throw new Error('Missing or invalid Authorization token.');
    }

    const parts = token.split('.');

    if (parts.length !== 3) {
        throw new Error('Malformed JWT structure.');
    }

    const [headerPart, payloadPart, signaturePart] = parts;
    const header = decodeJsonPart(headerPart);
    const payload = decodeJsonPart(payloadPart);

    if (header.alg !== 'RS256' || !header.kid) {
        throw new Error('Unsupported JWT algorithm or missing kid header.');
    }

    const certs = await getPublicCerts();
    const cert = certs[header.kid];
    if (!cert) {
        throw new Error('No matching public key found for token kid.');
    }

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerPart}.${payloadPart}`);
    const signatureBuffer = Buffer.from(signaturePart, 'base64url');
    const isSignatureValid = verifier.verify(cert, signatureBuffer);

    if (!isSignatureValid) {
        throw new Error('Invalid token cryptographic signature.');
    }

    validateClaims(payload, projectId);

    return {
        uid: payload.sub,
        email: payload.email,
        name: payload.name || payload.email,
    };
}

async function getPublicCerts() {
    const now = Date.now();

    if (cachedCerts && now < cacheExpiresAt) {
        return cachedCerts;
    }

    const response = await fetch(CERTS_URL);

    if (!response.ok) {
        throw new Error(`Failed to fetch Google public certificates: ${response.status}`);
    }

    const cacheControl = response.headers.get('cache-control') || '';
    const match = cacheControl.match(/max-age=(\d+)/);
    const maxAgeSeconds = match ? parseInt(match[1], 10) : 3600;

    cachedCerts = await response.json();
    cacheExpiresAt = now + maxAgeSeconds * 1000;

    return cachedCerts;
}

function decodeJsonPart(base64UrlPart) {
    try {
        const jsonString = Buffer.from(base64UrlPart, 'base64url').toString('utf8');
        return JSON.parse(jsonString);
    } catch (err) {
        throw new Error('Failed to parse JWT component as JSON.', {cause: err});
    }
}

function validateClaims(payload, projectId) {
    const nowSeconds = Math.floor(Date.now() / 1000);

    if (payload.aud !== projectId) {
        throw new Error(`Invalid token audience: expected ${projectId}, got ${payload.aud}.`);
    }

    const expectedIssuer = `https://securetoken.google.com/${projectId}`;
    if (payload.iss !== expectedIssuer) {
        throw new Error(`Invalid token issuer: expected ${expectedIssuer}, got ${payload.iss}.`);
    }

    if (typeof payload.sub !== 'string' || !payload.sub.trim()) {
        throw new Error('Invalid token subject claim.');
    }

    if (payload.exp <= nowSeconds) {
        throw new Error('Token has expired.');
    }

    if (payload.iat > nowSeconds + 60) {
        throw new Error('Token issued in the future.');
    }
}
