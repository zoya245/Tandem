import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/errors.js';
import { getCurrentUser } from './auth.service.js';

export const MAX_AVATAR_BYTES = 4 * 1024 * 1024;

export function detectImageMime(buffer: Buffer): string | null {
  if (buffer.length < 12) return null;
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  const header6 = buffer.subarray(0, 6).toString('ascii');
  if (header6 === 'GIF87a' || header6 === 'GIF89a') return 'image/gif';
  if (buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP') {
    return 'image/webp';
  }
  return null;
}

export async function saveUserAvatar(userId: string, data: Buffer) {
  if (data.length === 0) throw new AppError(400, 'EMPTY_AVATAR', 'Choose an image file to upload');
  if (data.length > MAX_AVATAR_BYTES) {
    throw new AppError(413, 'AVATAR_TOO_LARGE', 'Profile photos must be 4 MB or smaller');
  }
  const mimeType = detectImageMime(data);
  if (!mimeType) {
    throw new AppError(
      400,
      'INVALID_AVATAR_TYPE',
      'Profile photos must be a PNG, JPEG, WebP, or GIF image',
    );
  }
  await prisma.$transaction(async (tx) => {
    const avatar = await tx.userAvatar.upsert({
      where: { userId },
      create: { userId, data, mimeType, version: 1 },
      update: { data, mimeType, version: { increment: 1 } },
      select: { version: true },
    });
    await tx.user.update({
      where: { id: userId },
      data: {
        avatarUrl: `/api/avatars/${userId}?v=${avatar.version}`,
        avatarPreset: null,
      },
    });
  });
  return getCurrentUser(userId);
}

export async function getUserAvatar(userId: string) {
  const avatar = await prisma.userAvatar.findUnique({
    where: { userId },
    select: { data: true, mimeType: true, version: true },
  });
  if (!avatar) throw new AppError(404, 'AVATAR_NOT_FOUND', 'Profile photo not found');
  return avatar;
}

export async function deleteUserAvatar(userId: string) {
  await prisma.$transaction([
    prisma.userAvatar.deleteMany({ where: { userId } }),
    prisma.user.update({
      where: { id: userId },
      data: { avatarUrl: null, avatarPreset: null },
    }),
  ]);
  return getCurrentUser(userId);
}
