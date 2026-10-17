import {useSyncExternalStore} from 'react';
import {
    auth,
    googleProvider,
    signInWithPopup,
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    signOut,
    onIdTokenChanged,
    sendPasswordResetEmail,
} from '../services/firebase.js';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001';
const VALID_ROLES = ['customer', 'host', 'admin'];

let authState = getInitialState();
const listeners = new Set();

export default function useAuth() {
    const state = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
    const role = state.role;

    return {
        ...state,
        firebaseUid: state.user?.firebaseUid || null,
        photoURL: state.user?.photoURL || null,
        isCustomer: role === 'customer',
        isHost: role === 'host',
        isAdmin: role === 'admin',
        loginWithGoogle,
        loginWithEmail,
        registerWithEmail,
        completeRegistration,
        sendPasswordReset,
        logout,
        clearError,
    };
}

async function loginWithGoogle() {
    updateState({loading: true, error: null});

    try {
        const credential = await signInWithPopup(auth, googleProvider);
        const idToken = await credential.user.getIdToken();
        const session = await exchangeTokenForSession(idToken);

        if (session.role === 'unregistered') {
            updateState({
                loading: false,
                role: 'unregistered',
                isAuthenticated: false,
                pendingToken: idToken,
                user: {
                    name: session.name || credential.user.displayName || credential.user.email.split('@')[0],
                    email: session.email || credential.user.email,
                    firebaseUid: session.firebaseUid || credential.user.uid,
                    photoURL: credential.user.photoURL || null,
                },
                error: null,
            });
            return {role: 'unregistered'};
        }

        updateState({
            loading: false,
            role: session.role,
            isAuthenticated: true,
            pendingToken: null,
            user: {
                name: session.name || credential.user.displayName,
                email: session.email || credential.user.email,
                userId: session.userId,
                firebaseUid: session.firebaseUid || credential.user.uid,
                photoURL: credential.user.photoURL || null,
            },
            error: null,
        });

        return {role: session.role};
    } catch (err) {
        const friendlyMessage = mapAuthError(err);
        updateState({loading: false, error: friendlyMessage});
        throw new Error(friendlyMessage, {cause: err});
    }
}

async function loginWithEmail(email, password) {
    updateState({loading: true, error: null});

    try {
        const credential = await signInWithEmailAndPassword(auth, email, password);
        const idToken = await credential.user.getIdToken();
        const session = await exchangeTokenForSession(idToken);

        if (session.role === 'unregistered') {
            updateState({
                loading: false,
                role: 'unregistered',
                isAuthenticated: false,
                pendingToken: idToken,
                user: {
                    name: session.name || email.split('@')[0],
                    email: session.email || email,
                    firebaseUid: session.firebaseUid || credential.user.uid,
                    photoURL: credential.user.photoURL || null,
                },
                error: null,
            });
            return {role: 'unregistered'};
        }

        updateState({
            loading: false,
            role: session.role,
            isAuthenticated: true,
            pendingToken: null,
            user: {
                name: session.name || email.split('@')[0],
                email: session.email || email,
                userId: session.userId,
                firebaseUid: session.firebaseUid || credential.user.uid,
                photoURL: credential.user.photoURL || null,
            },
            error: null,
        });

        return {role: session.role};
    } catch (err) {
        const friendlyMessage = mapAuthError(err);
        updateState({loading: false, error: friendlyMessage});
        throw new Error(friendlyMessage, {cause: err});
    }
}

async function registerWithEmail(email, password, name, selectedRole) {
    updateState({loading: true, error: null});

    try {
        const credential = await createUserWithEmailAndPassword(auth, email, password);
        const idToken = await credential.user.getIdToken();

        const registered = await sendRegisterRequest({
            idToken,
            user_type: selectedRole,
            name: name || email.split('@')[0],
        });

        updateState({
            loading: false,
            role: registered.role,
            isAuthenticated: true,
            pendingToken: null,
            user: {
                name: registered.name,
                email: registered.email,
                userId: registered.userId,
                firebaseUid: registered.firebaseUid || credential.user.uid,
                photoURL: credential.user.photoURL || null,
            },
            error: null,
        });

        return {role: registered.role};
    } catch (err) {
        const friendlyMessage = mapAuthError(err);
        updateState({loading: false, error: friendlyMessage});
        throw new Error(friendlyMessage, {cause: err});
    }
}

async function completeRegistration(selectedRole, confirmedName) {
    updateState({loading: true, error: null});

    try {
        const idToken = authState.pendingToken || (auth.currentUser ? await auth.currentUser.getIdToken() : null);

        if (!idToken) {
            throw new Error('Authentication session lost. Please sign in again.');
        }

        const registered = await sendRegisterRequest({
            idToken,
            user_type: selectedRole,
            name: confirmedName || authState.user?.name,
        });

        updateState({
            loading: false,
            role: registered.role,
            isAuthenticated: true,
            pendingToken: null,
            user: {
                name: registered.name,
                email: registered.email,
                userId: registered.userId,
                firebaseUid: registered.firebaseUid || auth.currentUser?.uid,
                photoURL: auth.currentUser?.photoURL || null,
            },
            error: null,
        });

        return {role: registered.role};
    } catch (err) {
        const friendlyMessage = mapAuthError(err);
        updateState({loading: false, error: friendlyMessage});
        throw new Error(friendlyMessage, {cause: err});
    }
}

async function sendPasswordReset(email) {
    if (!email || !email.trim()) {
        const message = 'Please enter your email address.';
        updateState({error: message});
        throw new Error(message);
    }

    updateState({loading: true, error: null});

    try {
        await sendPasswordResetEmail(auth, email.trim());
        updateState({loading: false, error: null});
        return {success: true};
    } catch (err) {
        const friendlyMessage = mapAuthError(err);
        updateState({loading: false, error: friendlyMessage});
        throw new Error(friendlyMessage, {cause: err});
    }
}

async function logout() {
    try {
        await signOut(auth).catch(() => {
        });
    } finally {
        updateState({
            user: null,
            role: null,
            isAuthenticated: false,
            pendingToken: null,
            error: null,
            loading: false,
        });
    }
}

function clearError() {
    updateState({error: null});
}

function subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

function getSnapshot() {
    return authState;
}

function emitChange() {
    for (const listener of listeners) {
        listener();
    }
}

function updateState(partial) {
    authState = {...authState, ...partial};
    if (authState.role && VALID_ROLES.includes(authState.role)) {
        localStorage.setItem('user_role', authState.role);
        if (authState.user) {
            localStorage.setItem('user_profile', JSON.stringify(authState.user));
        }
    } else if (authState.role === null) {
        localStorage.removeItem('user_role');
        localStorage.removeItem('user_profile');
    }
    emitChange();
}

async function exchangeTokenForSession(idToken) {
    const response = await fetch(`${API_BASE_URL}/auth/session`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({idToken}),
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
        throw new Error(data?.message || 'Server failed to verify authentication session.');
    }

    return data;
}

async function sendRegisterRequest(payload) {
    const response = await fetch(`${API_BASE_URL}/auth/register`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${payload.idToken}`,
        },
        body: JSON.stringify(payload),
    });

    const data = await response.json();
    if (!response.ok || !data.success) {
        throw new Error(data?.message || 'Registration failed.');
    }

    return data;
}

function mapAuthError(error) {
    if (!error) return 'An unexpected error occurred.';
    const code = error.code || '';
    const message = error.message || '';

    if (
        code === 'auth/user-cancelled' ||
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request'
    ) {
        return 'Sign-in prompt was canceled. Please try again.';
    }
    if (code === 'auth/network-request-failed') {
        return 'Network connection failed. Please check your internet connection.';
    }
    if (code === 'auth/email-already-in-use') {
        return 'An account already exists with this email. Please sign in instead.';
    }
    if (code === 'auth/wrong-password' || code === 'auth/invalid-credential' || code === 'auth/user-not-found') {
        return 'Invalid email or password.';
    }
    if (code === 'auth/weak-password') {
        return 'Password must be at least 6 characters.';
    }

    return message;
}

function getInitialState() {
    const rawRole = typeof localStorage !== 'undefined' ? localStorage.getItem('user_role') : null;
    const role = sanitizeRole(rawRole);
    let user = null;

    if (typeof localStorage !== 'undefined') {
        try {
            const rawUser = localStorage.getItem('user_profile');
            if (rawUser) user = JSON.parse(rawUser);
        } catch {
            user = null;
        }
    }

    return {
        user,
        role,
        isAuthenticated: role !== null,
        loading: false,
        error: null,
        pendingToken: null,
    };
}

function sanitizeRole(rawRole) {
    if (typeof rawRole !== 'string') return null;
    const normalized = rawRole.trim().toLowerCase();
    return VALID_ROLES.includes(normalized) ? normalized : null;
}

if (typeof window !== 'undefined') {
    onIdTokenChanged(auth, async (firebaseUser) => {
        if (!firebaseUser && authState.isAuthenticated) {
            updateState({
                user: null,
                role: null,
                isAuthenticated: false,
                pendingToken: null,
            });
        }
    });
}
