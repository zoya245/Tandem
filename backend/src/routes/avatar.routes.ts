import express, { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { uploadLimiter } from '../middleware/rate-limit.js';
import {
  MAX_AVATAR_BYTES,
  deleteUserAvatar,
  getUserAvatar,
  saveUserAvatar,
} from '../services/avatar.service.js';
import { notifyProfileUpdated } from '../services/user.service.js';
import { asyncHandler } from '../utils/async-handler.js';
import { AppError } from '../utils/errors.js';

export const avatarRouter = Router();

avatarRouter.get(
  '/:userId',
  requireAuth,
  asyncHandler(async (req, res) => {
    const userId = req.params.userId!;
    const avatar = await getUserAvatar(userId);
    const etag = `"avatar-${userId}-${avatar.version}"`;
    res.setHeader('ETag', etag);
    res.setHeader('Cache-Control', 'private, max-age=31536000, immutable');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'");
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    if (req.headers['if-none-match'] === etag) {
      res.status(304).end();
      return;
    }
    res.setHeader('Content-Type', avatar.mimeType);
    res.send(Buffer.from(avatar.data));
  }),
);

const rawAvatarBody = express.raw({
  type: () => true,
  limit: MAX_AVATAR_BYTES,
});

const handleUpload = asyncHandler(async (req, res) => {
  if (!Buffer.isBuffer(req.body)) {
    throw new AppError(400, 'INVALID_AVATAR_BODY', 'Send the image file as the request body');
  }
  const user = await saveUserAvatar(req.user!.id, req.body);
  await notifyProfileUpdated(user);
  res.json({ user });
});

avatarRouter.put('/me', requireAuth, uploadLimiter, rawAvatarBody, handleUpload);
avatarRouter.post('/me', requireAuth, uploadLimiter, rawAvatarBody, handleUpload);

avatarRouter.delete(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await deleteUserAvatar(req.user!.id);
    await notifyProfileUpdated(user);
    res.json({ user });
  }),
);
