import { Router, type Request } from 'express';
import { parse } from 'cookie';
import { z } from 'zod';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { SESSION_COOKIE, requireAuth } from '../middleware/auth.js';
import { authLimiter, consumeLimit, registerLimiter } from '../middleware/rate-limit.js';
import { realtime } from '../realtime/emitter.js';
import {
  authenticateUser,
  changePassword,
  getCurrentUser,
  registerUser,
} from '../services/auth.service.js';
import {
  isEmailVerificationEnabled,
  sendVerificationEmail,
  verifyEmailToken,
} from '../services/email.service.js';
import { asyncHandler } from '../utils/async-handler.js';
import {
  revokeOtherSessions,
  revokeSession,
  signToken,
  trackSession,
  verifyToken,
  type TokenPayload,
} from '../utils/auth.js';
import { AppError } from '../utils/errors.js';
import { changePasswordSchema, loginSchema, registerSchema } from '../validators/auth.js';

export const authRouter = Router();

const cookieOptions = {
  httpOnly: true,
  secure: env.COOKIE_SECURE || env.NODE_ENV === 'production',
  sameSite: env.NODE_ENV === 'production' ? ('none' as const) : ('lax' as const),
  maxAge: 7 * 24 * 60 * 60 * 1000,
  path: '/',
};

function requestTokenPayload(req: Request): TokenPayload | null {
  const bearer = req.headers.authorization?.startsWith('Bearer ')
    ? req.headers.authorization.slice(7)
    : undefined;
  const token = bearer ?? parse(req.headers.cookie ?? '')[SESSION_COOKIE];
  return token ? verifyToken(token) : null;
}

authRouter.post(
  '/register',
  registerLimiter,
  asyncHandler(async (req, res) => {
    const input = registerSchema.parse(req.body);
    const user = await registerUser(input);
    const token = signToken(user);
    void trackSession(verifyToken(token));
    let verificationEmailSent = false;
    if (isEmailVerificationEnabled()) {
      try {
        await sendVerificationEmail(user);
        verificationEmailSent = true;
      } catch (error) {
        logger.warn({ err: error, userId: user.id }, 'Registration verification email failed');
      }
    }
    res.cookie(SESSION_COOKIE, token, cookieOptions).status(201).json({ user, verificationEmailSent });
  }),
);

authRouter.post(
  '/login',
  authLimiter,
  asyncHandler(async (req, res) => {
    const input = loginSchema.parse(req.body);
    const user = await authenticateUser(input.email, input.password);
    const token = signToken(user);
    void trackSession(verifyToken(token));
    res.cookie(SESSION_COOKIE, token, cookieOptions).json({ user });
  }),
);

authRouter.post(
  '/logout',
  requireAuth,
  asyncHandler(async (req, res) => {
    const payload = requestTokenPayload(req);
    if (payload) {
      await revokeSession(payload);
      realtime()?.in(`session:${payload.jti}`).disconnectSockets(true);
    }
    res
      .clearCookie(SESSION_COOKIE, { ...cookieOptions, maxAge: undefined })
      .status(204)
      .end();
  }),
);

authRouter.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json({ user: await getCurrentUser(req.user!.id) });
  }),
);

authRouter.post(
  '/change-password',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = changePasswordSchema.parse(req.body);
    const user = await changePassword(req.user!.id, currentPassword, newPassword);
    const currentJti = req.user?.jti ?? '';
    const revokedOtherSessions = await revokeOtherSessions(req.user!.id, currentJti);
    res.json({ user, revokedOtherSessions });
  }),
);

authRouter.post(
  '/verify-email',
  authLimiter,
  asyncHandler(async (req, res) => {
    const { token } = z
      .object({ token: z.string().trim().min(1).max(256) })
      .parse(req.body);
    await verifyEmailToken(token);
    res.json({ verified: true });
  }),
);

authRouter.post(
  '/resend-verification',
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!isEmailVerificationEnabled()) {
      throw new AppError(400, 'EMAIL_VERIFICATION_DISABLED', 'Email verification is not enabled');
    }
    const userId = req.user!.id;
    if ((await consumeLimit('email-verify', userId, 60_000)) > 1) {
      throw new AppError(429, 'RATE_LIMITED', 'Please wait a minute before requesting another email');
    }
    const user = await getCurrentUser(userId);
    if (user.emailVerifiedAt) {
      res.json({ sent: false, alreadyVerified: true });
      return;
    }
    try {
      await sendVerificationEmail(user);
    } catch (error) {
      logger.warn({ err: error, userId }, 'Verification email resend failed');
      throw new AppError(
        502,
        'EMAIL_SEND_FAILED',
        'We could not send the verification email right now. Please try again shortly.',
      );
    }
    res.json({ sent: true });
  }),
);
