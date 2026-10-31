import {Router} from 'express';
import knex from '../database.js';
import {verifyFirebaseToken} from '../utils/firebase-token.js';
import {
    findUserByFirebaseOrEmail,
    syncUserRecord,
    toUserSession,
} from '../utils/auth-user.js';

const router = Router();

router.post('/session', async (req, res) => {
    try {
        const verified = await verifyFirebaseToken(req);
        const existingUser = await findUserByFirebaseOrEmail(verified);

        if (existingUser) {
            const syncedUser = await syncUserRecord(existingUser, verified);
            return res.json(toUserSession(syncedUser, verified.uid));
        }

        return res.json({
            success: true,
            role: 'unregistered',
            name: verified.name || verified.email?.split('@')[0],
            email: verified.email,
            firebaseUid: verified.uid,
        });
    } catch (error) {
        return res.status(401).json({
            success: false,
            message: error.message || 'Authentication session could not be established.',
        });
    }
});

router.post('/register', async (req, res) => {
    try {
        const verified = await verifyFirebaseToken(req);
        const {user_type: userType, name} = req.body || {};

        if (!['customer', 'host'].includes(userType)) {
            return res.status(400).json({
                success: false,
                message: 'Given role cannot be self-registered. Only customer or host roles are allowed.',
            });
        }

        const existingUser = await findUserByFirebaseOrEmail(verified);

        if (existingUser) {
            const syncedUser = await syncUserRecord(existingUser, verified, {
                role: userType,
                name: (name || verified.name || existingUser.name).trim(),
            });
            return res.json(toUserSession(syncedUser, verified.uid));
        }

        const fullName = (name || verified.name || '').trim() || verified.email.split('@')[0];

        const [userId] = await knex('app_user').insert({
            firebase_uid: verified.uid,
            name: fullName,
            email: verified.email,
            user_type: userType,
        });

        return res.status(201).json(toUserSession({
            user_id: userId,
            firebase_uid: verified.uid,
            name: fullName,
            email: verified.email,
            user_type: userType,
        }, verified.uid));
    } catch (error) {
        return res.status(400).json({
            success: false,
            message: error.message || 'Registration failed.',
        });
    }
});

export default router;
