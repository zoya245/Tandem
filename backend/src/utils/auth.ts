import jwt, { type SignOptions } from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import { env } from '../config/env.js';
import { getRedis } from '../config/redis.js';
import { AppError } from './errors.js';
import { logger } from '../config/logger.js';
import { realtime } from '../realtime/emitter.js';

export type TokenPayload = { sub: string; username: string; jti: string; exp: number };

export function signToken(user: { id: string; username: string }): string {
  return jwt.sign({ username: user.username }, env.JWT_SECRET, {
    subject: user.id,
    jwtid: randomUUID(),
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
    issuer: 'relay-api',
    audience: 'relay-web',
  });
}

export function verifyToken(token: string): TokenPayload {
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, {
      issuer: 'relay-api',
      audience: 'relay-web',
      algorithms: ['HS256'],
    });
    if (
      typeof payload === 'string' ||
      !payload.sub ||
      typeof payload.username !== 'string' ||
      !payload.jti ||
      !payload.exp
    )
      throw new Error('Malformed token');
    return { sub: payload.sub, username: payload.username, jti: payload.jti, exp: payload.exp };
  } catch {
    throw new AppError(401, 'INVALID_TOKEN', 'Authentication is invalid or expired');
  }
}

export async function assertSession(payload: TokenPayload): Promise<void> {
  if (payload.exp <= Date.now() / 1000) throw new AppError(401, 'INVALID_TOKEN', 'Session expired');
  let revoked: number;
  try {
    const redis = await getRedis();
    revoked = await redis.exists(`session:revoked:${payload.jti}`);
  } catch {
    throw new AppError(
      503,
      'SESSION_STORE_UNAVAILABLE',
      'Session verification is temporarily unavailable',
    );
  }
  if (revoked) throw new AppError(401, 'INVALID_TOKEN', 'Session ended');
}

export async function revokeSession(payload: TokenPayload): Promise<void> {
  const redis = await getRedis();
  await redis.set(`session:revoked:${payload.jti}`, '1', {
    EX: Math.max(1, Math.ceil(payload.exp - Date.now() / 1000)),
  });
  try {
    await redis.hDel(`sessions:user:${payload.sub}`, payload.jti);
  } catch (error) {
    logger.warn({ err: error }, 'Session registry cleanup failed');
  }
}

export async function trackSession(payload: TokenPayload): Promise<void> {
  try {
    const redis = await getRedis();
    const key = `sessions:user:${payload.sub}`;
    await redis.hSet(key, { [payload.jti]: String(payload.exp) });
    await redis.expire(key, 8 * 24 * 60 * 60);
  } catch (error) {
    logger.warn({ err: error }, 'Session registry tracking failed');
  }
}

export async function revokeOtherSessions(userId: string, currentJti: string): Promise<number> {
  try {
    const redis = await getRedis();
    const key = `sessions:user:${userId}`;
    const sessions = await redis.hGetAll(key);
    const nowSeconds = Math.ceil(Date.now() / 1000);
    const stale: string[] = [];
    let revoked = 0;
    for (const [jti, rawExp] of Object.entries(sessions)) {
      if (jti === currentJti) continue;
      const exp = Number(rawExp);
      if (!Number.isFinite(exp) || exp <= nowSeconds) {
        stale.push(jti);
        continue;
      }
      await redis.set(`session:revoked:${jti}`, '1', { EX: Math.max(1, exp - nowSeconds) });
      realtime()?.in(`session:${jti}`).disconnectSockets(true);
      stale.push(jti);
      revoked += 1;
    }
    if (stale.length > 0) await redis.hDel(key, stale);
    return revoked;
  } catch (error) {
    logger.warn({ err: error, userId }, 'Revoking other sessions failed');
    return 0;
  }
}
