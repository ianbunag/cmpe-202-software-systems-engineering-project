import {Router} from 'express';
import knex from '../database.js';
import {verifyFirebaseToken} from '../utils/firebase-token.js';

const router = Router();

router.post('/session', async (req, res) => {
    try {
        const verified = await verifyFirebaseToken(req);
        const appUser = await knex('app_user').where({firebase_uid: verified.uid}).first();

        if (appUser) {
            return res.json({
                success: true,
                role: appUser.user_type,
                name: appUser.name,
                email: appUser.email,
                userId: appUser.user_id,
                firebaseUid: appUser.firebase_uid,
            });
        }

        return res.json({
            success: true,
            role: 'unregistered',
            name: verified.name || verified.email.split('@')[0],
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

        const existingUser = await knex('app_user')
            .where({firebase_uid: verified.uid})
            .orWhere({email: verified.email})
            .first();

        if (existingUser) {
            if (existingUser.firebase_uid === verified.uid) {
                return res.json({
                    success: true,
                    role: existingUser.user_type,
                    name: existingUser.name,
                    email: existingUser.email,
                    userId: existingUser.user_id,
                    firebaseUid: existingUser.firebase_uid,
                });
            }

            const updatedRole = existingUser.user_type === 'admin' ? 'admin' : userType;
            const updatedName = (name || verified.name || existingUser.name).trim();

            await knex('app_user')
                .where({user_id: existingUser.user_id})
                .update({
                    firebase_uid: verified.uid,
                    name: updatedName,
                    user_type: updatedRole,
                });

            return res.json({
                success: true,
                role: updatedRole,
                name: updatedName,
                email: existingUser.email,
                userId: existingUser.user_id,
                firebaseUid: verified.uid,
            });
        }

        const fullName = (name || verified.name || '').trim() || verified.email.split('@')[0];

        const [userId] = await knex('app_user').insert({
            firebase_uid: verified.uid,
            name: fullName,
            email: verified.email,
            user_type: userType,
        });

        return res.status(201).json({
            success: true,
            role: userType,
            name: fullName,
            email: verified.email,
            userId,
            firebaseUid: verified.uid,
        });
    } catch (error) {
        return res.status(400).json({
            success: false,
            message: error.message || 'Registration failed.',
        });
    }
});

export default router;
