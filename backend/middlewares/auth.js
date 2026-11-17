import knex from '../database.js';
import { verifyFirebaseToken } from '../utils/firebase-token.js';

export default function requireAuth(allowedRoles = [], {unauthorizedStatus = 401} = {}) {
  return async (req, res, next) => {
    try {
      const verified = await verifyFirebaseToken(req);
      const appUser = await knex('app_user').where({ firebase_uid: verified.uid }).first();

      const userRole = appUser ? appUser.user_type : 'unregistered';

      if (allowedRoles.length > 0 && !allowedRoles.includes(userRole)) {
        return res.status(403).json({
          success: false,
          message: 'Forbidden: Insufficient permissions.',
        });
      }

      req.user = {
        userId: appUser?.user_id ?? null,
        firebaseUid: verified.uid,
        role: userRole,
        name: appUser?.name ?? verified.name,
        email: verified.email,
      };

      return next();
    } catch (err) {
      return res.status(unauthorizedStatus).json({
        success: false,
        message: err.message || 'Unauthorized: Token validation failed.',
      });
    }
  };
}
