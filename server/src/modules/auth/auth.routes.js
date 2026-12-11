import { loginSchema, registerSchema } from '@bifrost/shared';
import { Router } from 'express';
import { authRateLimiter } from '../../middleware/rateLimit.js';
import { requireUser } from '../../middleware/requireUser.js';
import { validate } from '../../middleware/validate.js';
import { login, logout, me, register } from './auth.controller.js';

export const authRouter = Router();

authRouter.post('/register', authRateLimiter, validate({ body: registerSchema }), register);
authRouter.post('/login', authRateLimiter, validate({ body: loginSchema }), login);
authRouter.post('/logout', logout);
authRouter.get('/me', requireUser, me);
