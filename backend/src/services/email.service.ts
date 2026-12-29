import { createHash, randomBytes } from 'node:crypto';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/errors.js';

const TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

export function isEmailVerificationEnabled(): boolean {
  return Boolean(env.RESEND_API_KEY);
}

export function isEmailVerificationRequired(): boolean {
  return isEmailVerificationEnabled() && env.EMAIL_VERIFICATION_REQUIRED;
}

export function emailVerificationBaseUrl(): string {
  const fallback = env.FRONTEND_ORIGIN.split(',')[0]?.trim() || 'http://localhost:5173';
  return (env.APP_PUBLIC_URL ?? fallback).replace(/\/+$/, '');
}

function hashToken(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex');
}

export async function issueEmailVerificationToken(userId: string): Promise<string> {
  const rawToken = randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  await prisma.emailVerificationToken.deleteMany({
    where: { userId, expiresAt: { lte: new Date() } },
  });
  await prisma.emailVerificationToken.create({
    data: { userId, tokenHash, expiresAt: new Date(Date.now() + TOKEN_TTL_MS) },
  });
  return rawToken;
}

export async function sendEmailViaResend(input: {
  to: string;
  subject: string;
  html: string;
}): Promise<void> {
  if (!env.RESEND_API_KEY) {
    throw new AppError(400, 'EMAIL_VERIFICATION_DISABLED', 'Email delivery is not configured');
  }
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: env.EMAIL_FROM,
      to: [input.to],
      subject: input.subject,
      html: input.html,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    throw new Error(`Resend email API returned status ${response.status}`);
  }
}

export async function sendVerificationEmail(user: {
  id: string;
  email: string;
  displayName: string;
}): Promise<void> {
  const rawToken = await issueEmailVerificationToken(user.id);
  const url = `${emailVerificationBaseUrl()}/verify-email?token=${rawToken}`;
  const safeName = user.displayName.replace(/[<>&"]/g, '');
  await sendEmailViaResend({
    to: user.email,
    subject: 'Verify your email for Tandem',
    html: [
      `<p>Hi ${safeName || 'there'},</p>`,
      '<p>Confirm this email address for your Tandem account:</p>',
      `<p><a href="${url}">Verify email address</a></p>`,
      `<p>This link expires in 24 hours. If the button does not work, paste this URL into your browser:</p>`,
      `<p>${url}</p>`,
      '<p>If you did not create a Tandem account, you can ignore this email.</p>',
    ].join(''),
  });
}

export async function verifyEmailToken(rawToken: string) {
  const tokenHash = hashToken(rawToken);
  const record = await prisma.emailVerificationToken.findUnique({
    where: { tokenHash },
    select: { id: true, userId: true, expiresAt: true },
  });
  if (!record || record.expiresAt.getTime() <= Date.now()) {
    if (record) {
      await prisma.emailVerificationToken.delete({ where: { id: record.id } });
    }
    throw new AppError(
      400,
      'INVALID_VERIFICATION_TOKEN',
      'This verification link is invalid or has expired. Request a new one from your profile.',
    );
  }
  await prisma.$transaction([
    prisma.user.update({
      where: { id: record.userId },
      data: { emailVerifiedAt: new Date() },
    }),
    prisma.emailVerificationToken.deleteMany({ where: { userId: record.userId } }),
  ]);
}

export async function assertEmailVerified(userId: string): Promise<void> {
  if (!isEmailVerificationRequired()) return;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { emailVerifiedAt: true },
  });
  if (!user) throw new AppError(401, 'ACCOUNT_NOT_FOUND', 'Account no longer exists');
  if (!user.emailVerifiedAt) {
    throw new AppError(
      403,
      'EMAIL_VERIFICATION_REQUIRED',
      'Verify your email address before starting chats or sending messages',
    );
  }
}
