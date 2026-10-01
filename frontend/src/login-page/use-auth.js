const COOKIE_NAME = 'user_role';
const VALID_ROLES = ['customer', 'host', 'admin'];

export default function useAuth() {
    const rawRole = getCookie(COOKIE_NAME);
    const role = sanitizeRole(rawRole);

    return {
        role,
        isAuthenticated: role !== null,
        isCustomer: role === 'customer',
        isHost: role === 'host',
        isAdmin: role === 'admin',
        login: setRoleCookie,
        logout: clearRoleCookie,
    };
}

function setRoleCookie(role) {
    const sanitized = sanitizeRole(role);

    if (!sanitized) {
        return;
    }

    document.cookie = `${COOKIE_NAME}=${encodeURIComponent(sanitized)}; path=/; SameSite=Lax`;
}

function clearRoleCookie() {
    document.cookie = `${COOKIE_NAME}=; path=/; max-age=0; SameSite=Lax`;
}

function getCookie(name) {
    if (typeof document === 'undefined') {
        return null;
    }

    const prefix = `${encodeURIComponent(name)}=`;
    const cookies = document.cookie.split(';');

    for (const cookie of cookies) {
        const trimmed = cookie.trim();
        if (trimmed.startsWith(prefix)) {
            return decodeURIComponent(trimmed.substring(prefix.length));
        }
    }

    return null;
}

function sanitizeRole(rawRole) {
    if (typeof rawRole !== 'string') {
        return null;
    }

    const normalized = rawRole.trim().toLowerCase();
    return VALID_ROLES.includes(normalized) ? normalized : null;
}
