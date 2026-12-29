import { z } from 'zod';

export const ALLOWED_ATTACHMENT_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'application/pdf',
  'text/plain',
  'text/csv',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/zip',
] as const;

export const INLINE_IMAGE_MIME_TYPES = new Set<string>([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

export const attachmentSchema = z.object({
  fileName: z.string().trim().min(1).max(255),
  mimeType: z.enum(ALLOWED_ATTACHMENT_MIME_TYPES),
  fileSize: z
    .number()
    .int()
    .positive()
    .max(10 * 1024 * 1024),
  storageKey: z.string().min(1).max(500),
});

export const attachmentUrlQuerySchema = z.object({
  disposition: z.enum(['attachment', 'inline']).default('attachment'),
});

// Matches a single emoji or emoji sequence (ZWJ, skin-tone, variation selector)
// without permitting whitespace, ASCII letters/digits, or arbitrary text.
const EMOJI_PATTERN = /^(?:\p{Extended_Pictographic}|\p{Emoji_Component}|\u200d|\ufe0f)+$/u;

export const reactionEmojiSchema = z
  .string()
  .trim()
  .min(1)
  .max(16)
  .refine((value) => /\p{Extended_Pictographic}/u.test(value) && EMOJI_PATTERN.test(value), {
    message: 'A valid emoji is required',
  });

export const reactionSchema = z.object({
  emoji: reactionEmojiSchema,
});

export const socketReactionSchema = reactionSchema.extend({
  messageId: z.string().uuid(),
});

export const createMessageSchema = z.object({
  clientMessageId: z.string().min(1).max(100),
  content: z.string().trim().min(1).max(10_000),
  type: z.enum(['TEXT', 'IMAGE', 'FILE']).default('TEXT'),
  replyToMessageId: z.string().uuid().nullable().optional(),
  attachments: z.array(attachmentSchema).max(5).default([]),
});

export const socketMessageSchema = createMessageSchema.extend({
  conversationId: z.string().uuid(),
});
export const editMessageSchema = z.object({ content: z.string().trim().min(1).max(10_000) });
export const socketEditMessageSchema = editMessageSchema.extend({ messageId: z.string().uuid() });
export const socketDeleteMessageSchema = z.object({ messageId: z.string().uuid() });
export const receiptSchema = z.object({
  conversationId: z.string().uuid(),
  messageId: z.string().uuid(),
});
export const typingSchema = z.object({ conversationId: z.string().uuid() });

export const messageSearchQuerySchema = z.object({
  q: z.string().trim().min(1).max(100),
});

export const paginationSchema = z.object({
  cursor: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
