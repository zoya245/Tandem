import type { Prisma } from '@prisma/client';

export const publicUserSelect = {
  id: true,
  username: true,
  displayName: true,
  avatarUrl: true,
  avatarPreset: true,
  bio: true,
  emailVerifiedAt: true,
  lastSeenAt: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

export const selfUserSelect = {
  ...publicUserSelect,
  email: true,
} satisfies Prisma.UserSelect;

export const attachmentSelect = {
  id: true,
  fileName: true,
  mimeType: true,
  fileSize: true,
  createdAt: true,
} satisfies Prisma.AttachmentSelect;

export const reactionSelect = {
  id: true,
  emoji: true,
  userId: true,
  createdAt: true,
  user: { select: publicUserSelect },
} satisfies Prisma.MessageReactionSelect;

export const messageInclude = {
  sender: { select: publicUserSelect },
  replyTo: { select: { id: true, content: true, sender: { select: publicUserSelect } } },
  receipts: { select: { userId: true, deliveredAt: true, readAt: true } },
  attachments: { select: attachmentSelect },
  reactions: { select: reactionSelect, orderBy: { createdAt: 'asc' as const } },
} satisfies Prisma.MessageInclude;
