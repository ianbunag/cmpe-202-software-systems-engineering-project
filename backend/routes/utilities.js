import {Router} from 'express';

const router = Router();

router.get('/date', (req, res) => {
    res.json({
        year: new Date().getFullYear(),
        timestamp: new Date().toISOString(),
    });
});

export default router;
