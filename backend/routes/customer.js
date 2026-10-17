import { Router } from 'express';
import requireAuth from '../middlewares/auth.js';

const router = Router();

router.use(requireAuth(['customer']));

router.get('/example', (req, res) => {
  res.json({
    success: true,
    message: 'Welcome to the Customer API.',
    user: req.user,
  });
});

export default router;
