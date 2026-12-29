import type { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { conversationRoom, realtime, userRoom } from '../realtime/emitter.js';
import { AppError } from '../utils/errors.js';
import { publicUserSelect, selfUserSelect } from '../utils/selects.js';

export async function notifyProfileUpdated(user: { id: string }) {
  const io = realtime();
  if (!io) return;
  const memberships = await prisma.conversationMember.findMany({
    where: { userId: user.id },
    select: { conversationId: true },
  });
  const rooms = memberships.map(({ conversationId }) => conversationRoom(conversationId));
  if (rooms.length > 0) io.to(rooms).emit('profile:updated', user);
  io.to(userRoom(user.id)).emit('profile:updated', user);
}

export async function searchUsers(userId: string, query: string) {
  if (query.trim().length < 1) return [];
  return prisma.user.findMany({
    where: {
      id: { not: userId },
      OR: [
        { username: { contains: query, mode: 'insensitive' } },
        { displayName: { contains: query, mode: 'insensitive' } },
      ],
    },
    select: publicUserSelect,
    take: 20,
    orderBy: { displayName: 'asc' },
  });
}

export async function listDirectoryUsers(userId: string) {
  return prisma.user.findMany({
    where: { id: { not: userId } },
    select: publicUserSelect,
    take: 50,
    orderBy: [{ lastSeenAt: 'desc' }, { createdAt: 'asc' }],
  });
}

export async function getUser(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: publicUserSelect });
  if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
  return user;
}

export async function updateUser(
  userId: string,
  input: {
    displayName?: string;
    username?: string;
    bio?: string | null;
    avatarPreset?: string | null;
    avatarUrl?: string | null;
  },
) {
  const data: Prisma.UserUpdateInput = {};
  if (input.displayName !== undefined) data.displayName = input.displayName;
  if (input.username !== undefined) data.username = input.username.toLowerCase();
  if (input.bio !== undefined) data.bio = input.bio && input.bio.length > 0 ? input.bio : null;
  if (input.avatarPreset !== undefined) {
    data.avatarPreset = input.avatarPreset;
    if (input.avatarPreset !== null) data.avatarUrl = null;
  }
  if (input.avatarUrl !== undefined) {
    data.avatarUrl = input.avatarUrl;
    if (input.avatarUrl !== null) data.avatarPreset = null;
  }
  try {
    const user = await prisma.user.update({
      where: { id: userId },
      data,
      select: selfUserSelect,
    });
    await notifyProfileUpdated(user);
    return user;
  } catch (error) {
    const isUsernameConflict =
      error instanceof Error &&
      'code' in error &&
      (error as { code?: string }).code === 'P2002' &&
      String((error as { meta?: { target?: unknown } }).meta?.target ?? '').includes('username');
    if (isUsernameConflict) {
      throw new AppError(409, 'USERNAME_TAKEN', 'This username is already taken', {
        username: ['This username is already taken'],
      });
    }
    throw error;
  }
}
