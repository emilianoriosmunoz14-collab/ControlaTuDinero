import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { login, logout, me, register } from '../controllers/auth.controller.js';
import { requireAuth } from '../middlewares/requireAuth.js';
import { requestPasswordReset, resetPassword } from '../controllers/password-reset.controller.js';

export const authRouter = Router();

const registerLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
});

const loginLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Demasiados intentos. Intenta de nuevo más tarde' },
});

const forgotPasswordLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    message: 'Demasiadas solicitudes. Intenta de nuevo más tarde',
  },
});

const resetPasswordLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    message: 'Demasiados intentos. Intenta de nuevo más tarde',
  },
});

authRouter.post('/register', registerLimit, register);
authRouter.post('/forgot-password', forgotPasswordLimit, requestPasswordReset,);
authRouter.post('/reset-password', resetPasswordLimit, resetPassword,);
authRouter.post('/login', loginLimit, login);
authRouter.post('/logout', requireAuth, logout);
authRouter.get('/me', requireAuth, me);