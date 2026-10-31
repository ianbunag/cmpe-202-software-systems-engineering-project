import knex from '../database.js';

/**
 * Finds an app_user record by firebase_uid or fallback email.
 * @param {{ uid: string, email?: string }} verified
 * @returns {Promise<object|undefined>}
 */
export async function findUserByFirebaseOrEmail({uid, email}) {
    const query = knex('app_user').where({firebase_uid: uid});
    if (email) {
        query.orWhere({email});
    }
    return query.first();
}

/**
 * Synchronizes an existing app_user record with verified token details and optional role/name overrides.
 * @param {object} existingUser
 * @param {{ uid: string }} verified
 * @param {{ role?: string, name?: string }} [overrides]
 * @returns {Promise<object>}
 */
export async function syncUserRecord(existingUser, verified, {role, name} = {}) {
    const updates = {};

    if (existingUser.firebase_uid !== verified.uid) {
        updates.firebase_uid = verified.uid;
    }

    if (name && name !== existingUser.name) {
        updates.name = name.trim();
    }

    if (role && existingUser.user_type !== 'admin' && role !== existingUser.user_type) {
        updates.user_type = role;
    }

    if (Object.keys(updates).length > 0) {
        await knex('app_user')
            .where({user_id: existingUser.user_id})
            .update(updates);
    }

    return {
        ...existingUser,
        ...updates,
    };
}

/**
 * Formats a user entity into the standard user session response shape.
 * @param {object} user
 * @param {string} [fallbackUid]
 * @returns {object}
 */
export function toUserSession(user, fallbackUid) {
    return {
        success: true,
        role: user.user_type,
        name: user.name,
        email: user.email,
        userId: user.user_id,
        firebaseUid: user.firebase_uid || fallbackUid,
    };
}
