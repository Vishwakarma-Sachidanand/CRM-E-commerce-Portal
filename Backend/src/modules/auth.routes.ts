import { Router } from 'express';
import { currentUser } from '../middleware/auth.js';

export const authRouter = Router();

authRouter.get('/me', (req, res) => {
  res.json({ user: currentUser(req) });
});
