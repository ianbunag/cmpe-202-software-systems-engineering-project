import {Router} from 'express';
import knex from '../database.js';
import {sendNotFound} from '../utils/http-responses.js';

const router = Router();

router.get('/knex', async (req, res) => {
    const data = await knex('example').first();

    res.json({
        success: true,
        data: data.value,
    });
});

router.get('/not-found', (req, res) => {
    sendNotFound(res, 'The requested example resource was not found.');
});

export default router;
