import bcrypt from 'bcryptjs';
import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/errors.js';
import { selfUserSelect } from '../utils/selects.js';

type RegisterInput = { username: string; displayName: string; email: string; password: string };

function conflictFromTarget(error: unknown): AppError | null {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') return null;
  const target = (error.meta as { target?: string | string[] } | undefined)?.target;
  const fields = Array.isArray(target) ? target.join(' ') : String(target ?? '');
  if (fields.includes('username')) {
    return new AppError(409, 'USERNAME_TAKEN', 'This username is already taken', {
      username: ['This username is already taken'],
    });
  }
  return new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists', {
    email: ['An account with this email already exists'],
  });
}

export async function registerUser(input: RegisterInput) {
  const email = input.email.toLowerCase();
  const username = input.username.toLowerCase();
  const existing = await prisma.user.findFirst({
    where: { OR: [{ email }, { username }] },
    select: { email: true, username: true },
  });
  if (existing) {
    if (existing.username === username) {
      throw new AppError(409, 'USERNAME_TAKEN', 'This username is already taken', {
        username: ['This username is already taken'],
      });
    }
    throw new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists', {
      email: ['An account with this email already exists'],
    });
  }
  const passwordHash = await bcrypt.hash(input.password, 12);
  try {
    return await prisma.user.create({
      data: { email, username, displayName: input.displayName, passwordHash },
      select: selfUserSelect,
    });
  } catch (error) {
    throw conflictFromTarget(error) ?? error;
  }
}

export async function authenticateUser(email: string, password: string) {
  const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect');
  }
  return getCurrentUser(user.id);
}

export async function getCurrentUser(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: selfUserSelect,
  });
  if (!user) throw new AppError(401, 'ACCOUNT_NOT_FOUND', 'Account no longer exists');
  return user;
}

export async function changePassword(userId: string, currentPassword: string, newPassword: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, passwordHash: true },
  });
  if (!user) throw new AppError(401, 'ACCOUNT_NOT_FOUND', 'Account no longer exists');
  if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
    throw new AppError(400, 'INVALID_CURRENT_PASSWORD', 'Your current password is incorrect', {
      currentPassword: ['Your current password is incorrect'],
    });
  }
  const passwordHash = await bcrypt.hash(newPassword, 12);
  await prisma.user.update({ where: { id: userId }, data: { passwordHash } });
  return getCurrentUser(userId);
}
