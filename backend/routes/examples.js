import {Router} from 'express';
import knex from '../database.js';

const router = Router();

router.get('/knex', async (req, res) => {
    const data = await knex('example').first();

    res.json({
        success: true,
        data: data.value,
    });
});

export default router;
