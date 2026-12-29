import { z } from 'zod';

export const AVATAR_PRESETS = [
  'aurora',
  'sunset',
  'ocean',
  'forest',
  'lavender',
  'coral',
  'slate',
  'citrus',
] as const;

export const avatarPresetSchema = z.enum(AVATAR_PRESETS, {
  error: 'Choose a valid avatar preset',
});

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters')
  .regex(/[a-zA-Z]/, 'Password must include at least one letter')
  .regex(/[0-9]/, 'Password must include at least one number')
  .refine(
    (value) => Buffer.byteLength(value, 'utf8') <= 72,
    'Password must not exceed 72 UTF-8 bytes',
  );

export const usernameSchema = z
  .string()
  .trim()
  .min(3, 'Username must be at least 3 characters')
  .max(32, 'Username must be at most 32 characters')
  .regex(/^[a-zA-Z0-9_.-]+$/, 'Use only letters, numbers, dots, hyphens, or underscores');

const emailSchema = z
  .string()
  .trim()
  .email('Enter a valid email address')
  .max(254, 'Email address is too long');

export const registerSchema = z.object({
  username: usernameSchema,
  displayName: z.string().trim().min(1, 'Enter your display name').max(80, 'Display name must be at most 80 characters'),
  email: emailSchema,
  password: passwordSchema,
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Enter your password').max(72, 'Password is too long'),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Enter your current password').max(72),
  newPassword: passwordSchema,
});

export const updateProfileSchema = z.object({
  displayName: z.string().trim().min(1).max(80).optional(),
  username: usernameSchema.optional(),
  bio: z.string().trim().max(160, 'Bio must be 160 characters or fewer').nullable().optional(),
  avatarPreset: avatarPresetSchema.nullable().optional(),
  avatarUrl: z
    .string()
    .url()
    .max(2048)
    .startsWith('https://')
    .nullable()
    .optional(),
});
