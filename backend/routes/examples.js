import {Router} from 'express';
import knex from '../database.js';
import {sendNotFound} from '../utils/http-responses.js';

const router = Router();

router.get('/knex', async (req, res) => {
    const result = await knex('app_user').count('user_id as count').first();
    const count = Number(result?.count ?? 0);

    res.json({
        success: true,
        data: {count},
    });
});

router.get('/not-found', async (req, res) => {
    // Simulate network delay to demonstrate loading state.
    await new Promise((resolve) => setTimeout(resolve, 1500));
    sendNotFound(res, 'The requested example resource was not found.');
});

router.get('/error', async () => {
    // Simulate an unexpected error to demonstrate the global error handler.
    throw new Error('This is a simulated internal server error.');
});

export default router;
