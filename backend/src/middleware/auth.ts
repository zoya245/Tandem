import type { NextFunction, Request, Response } from 'express';
import { parse } from 'cookie';
import { assertSession, verifyToken } from '../utils/auth.js';
import { AppError } from '../utils/errors.js';
import { assertEmailVerified } from '../services/email.service.js';

export const SESSION_COOKIE = 'relay_session';

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const bearer = req.headers.authorization?.startsWith('Bearer ')
    ? req.headers.authorization.slice(7)
    : undefined;
  const token = bearer ?? parse(req.headers.cookie ?? '')[SESSION_COOKIE];
  if (!token) return next(new AppError(401, 'AUTH_REQUIRED', 'Authentication required'));
  void (async () => {
    try {
      const payload = verifyToken(token);
      await assertSession(payload);
      req.user = { id: payload.sub, username: payload.username, jti: payload.jti, exp: payload.exp };
      next();
    } catch (error) {
      next(error);
    }
  })();
}

export function requireVerifiedEmail(req: Request, _res: Response, next: NextFunction): void {
  if (!req.user) return next(new AppError(401, 'AUTH_REQUIRED', 'Authentication required'));
  void assertEmailVerified(req.user.id)
    .then(() => next())
    .catch((error: unknown) => next(error));
}
