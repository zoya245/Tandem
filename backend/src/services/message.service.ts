import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/errors.js';
import {
  attachmentSelect,
  messageInclude,
  publicUserSelect,
  reactionSelect,
} from '../utils/selects.js';
import { validateUploads } from './attachment.service.js';
import { requireMember } from './conversation.service.js';

type AttachmentInput = { fileName: string; mimeType: string; fileSize: number; storageKey: string };
type MessageInput = {
  clientMessageId: string;
  content: string;
  type: 'TEXT' | 'IMAGE' | 'FILE';
  replyToMessageId?: string | null;
  attachments?: AttachmentInput[];
};

export async function listMessages(
  conversationId: string,
  userId: string,
  cursor: string | undefined,
  limit: number,
) {
  await requireMember(conversationId, userId);
  if (
    cursor &&
    !(await prisma.message.findFirst({
      where: { id: cursor, conversationId },
      select: { id: true },
    }))
  )
    throw new AppError(400, 'INVALID_CURSOR', 'Cursor must belong to this conversation');
  const messages = await prisma.message.findMany({
    where: { conversationId },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  });
  const hasMore = messages.length > limit;
  const page = hasMore ? messages.slice(0, limit) : messages;
  const nextCursor = hasMore ? (page.at(-1)?.id ?? null) : null;
  if (!page.length) return { messages: [], nextCursor };

  // Hydrate only the returned page, not the pagination sentinel. Batch indexed
  // relations and share each public user record within this response (no N+1).
  const messageIds = page.map((message) => message.id);
  const replyIds = [
    ...new Set(
      page.flatMap((message) => (message.replyToMessageId ? [message.replyToMessageId] : [])),
    ),
  ];
  const [replies, receipts, attachments, reactions] = await Promise.all([
    replyIds.length
      ? prisma.message.findMany({
          where: { id: { in: replyIds }, conversationId },
          select: { id: true, content: true, senderId: true },
        })
      : [],
    prisma.messageReceipt.findMany({
      where: { messageId: { in: messageIds } },
      select: { messageId: true, userId: true, deliveredAt: true, readAt: true },
    }),
    prisma.attachment.findMany({
      where: { messageId: { in: messageIds } },
      select: { ...attachmentSelect, messageId: true },
    }),
    prisma.messageReaction.findMany({
      where: { messageId: { in: messageIds } },
      select: { id: true, messageId: true, userId: true, emoji: true, createdAt: true },
      orderBy: { createdAt: 'asc' },
    }),
  ]);
  const userIds = [
    ...new Set([
      ...page.flatMap((message) => (message.senderId ? [message.senderId] : [])),
      ...replies.flatMap((reply) => (reply.senderId ? [reply.senderId] : [])),
      ...reactions.map((reaction) => reaction.userId),
    ]),
  ];
  const users = userIds.length
    ? await prisma.user.findMany({ where: { id: { in: userIds } }, select: publicUserSelect })
    : [];
  const usersById = new Map(users.map((user) => [user.id, user]));
  const repliesById = new Map(replies.map((reply) => [reply.id, reply]));
  const receiptsByMessage = new Map<string, Array<Omit<(typeof receipts)[number], 'messageId'>>>();
  const attachmentsByMessage = new Map<
    string,
    Array<Omit<(typeof attachments)[number], 'messageId'>>
  >();
  const reactionsByMessage = new Map<
    string,
    Array<
      Omit<(typeof reactions)[number], 'messageId'> & {
        user: (typeof users)[number] | null;
      }
    >
  >();
  for (const { messageId, ...receipt } of receipts) {
    const group = receiptsByMessage.get(messageId) ?? [];
    group.push(receipt);
    receiptsByMessage.set(messageId, group);
  }
  for (const { messageId, ...attachment } of attachments) {
    const group = attachmentsByMessage.get(messageId) ?? [];
    group.push(attachment);
    attachmentsByMessage.set(messageId, group);
  }
  for (const { messageId, ...reaction } of reactions) {
    const group = reactionsByMessage.get(messageId) ?? [];
    group.push({ ...reaction, user: usersById.get(reaction.userId) ?? null });
    reactionsByMessage.set(messageId, group);
  }
  return {
    messages: page
      .map((message) => {
        const reply = message.replyToMessageId
          ? repliesById.get(message.replyToMessageId)
          : undefined;
        return {
          ...message,
          sender: message.senderId ? (usersById.get(message.senderId) ?? null) : null,
          replyTo: reply
            ? {
                id: reply.id,
                content: reply.content,
                sender: reply.senderId ? (usersById.get(reply.senderId) ?? null) : null,
              }
            : null,
          receipts: receiptsByMessage.get(message.id) ?? [],
          attachments: attachmentsByMessage.get(message.id) ?? [],
          reactions: reactionsByMessage.get(message.id) ?? [],
        };
      })
      .reverse(),
    nextCursor,
  };
}

export async function createMessage(conversationId: string, senderId: string, input: MessageInput) {
  await requireMember(conversationId, senderId);
  if (input.replyToMessageId) {
    const reply = await prisma.message.findFirst({
      where: { id: input.replyToMessageId, conversationId },
      select: { id: true },
    });
    if (!reply)
      throw new AppError(400, 'INVALID_REPLY', 'Reply target is not in this conversation');
  }
  const existing = await prisma.message.findUnique({
    where: { senderId_clientMessageId: { senderId, clientMessageId: input.clientMessageId } },
    include: messageInclude,
  });
  if (existing) {
    if (existing.conversationId !== conversationId)
      throw new AppError(409, 'IDEMPOTENCY_CONFLICT', 'Message ID was already used');
    return existing;
  }
  await validateUploads(senderId, input.attachments ?? []);
  const recipientIds = await prisma.conversationMember.findMany({
    where: { conversationId, userId: { not: senderId } },
    select: { userId: true },
  });
  const persistedId = randomUUID();
  try {
    const [message] = await prisma.$transaction([
      prisma.message.create({
        data: {
          id: persistedId,
          conversationId,
          senderId,
          clientMessageId: input.clientMessageId,
          content: input.content,
          type: input.type,
          replyToMessageId: input.replyToMessageId,
          receipts: { create: recipientIds.map(({ userId }) => ({ userId })) },
          attachments: { create: input.attachments ?? [] },
        },
        include: messageInclude,
      }),
      prisma.conversation.update({
        where: { id: conversationId },
        data: { updatedAt: new Date() },
      }),
      prisma.conversationMember.updateMany({
        where: { conversationId, archivedAt: { not: null } },
        data: { archivedAt: null },
      }),
      ...(env.QUEUE_URL
        ? [
            prisma.outboxJob.create({
              data: {
                payload: { type: 'MESSAGE_CREATED', messageId: persistedId, conversationId },
              },
            }),
          ]
        : []),
    ]);
    return message;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      const winner = await prisma.message.findUnique({
        where: { senderId_clientMessageId: { senderId, clientMessageId: input.clientMessageId } },
        include: messageInclude,
      });
      if (winner?.conversationId === conversationId) return winner;
    }
    throw error;
  }
}

export async function editMessage(messageId: string, userId: string, content: string) {
  const message = await prisma.message.findUnique({
    where: { id: messageId },
    select: { conversationId: true, senderId: true, deletedAt: true, createdAt: true },
  });
  if (!message) throw new AppError(404, 'MESSAGE_NOT_FOUND', 'Message not found');
  if (message.senderId !== userId)
    throw new AppError(403, 'NOT_MESSAGE_AUTHOR', 'Only the sender can edit this message');
  await requireMember(message.conversationId, userId);
  if (message.deletedAt)
    throw new AppError(409, 'MESSAGE_DELETED', 'Deleted messages cannot be edited');
  if (Date.now() - message.createdAt.getTime() > 15 * 60 * 1000)
    throw new AppError(409, 'EDIT_WINDOW_CLOSED', 'Messages can be edited for 15 minutes');
  return prisma.message.update({
    where: { id: messageId },
    data: { content },
    include: messageInclude,
  });
}

export async function deleteMessage(messageId: string, userId: string) {
  const message = await prisma.message.findUnique({
    where: { id: messageId },
    select: { conversationId: true, senderId: true },
  });
  if (!message) throw new AppError(404, 'MESSAGE_NOT_FOUND', 'Message not found');
  if (message.senderId !== userId)
    throw new AppError(403, 'NOT_MESSAGE_AUTHOR', 'Only the sender can delete this message');
  await requireMember(message.conversationId, userId);
  const [updated] = await prisma.$transaction([
    prisma.message.update({
      where: { id: messageId },
      data: {
        content: '',
        deletedAt: new Date(),
        attachments: { deleteMany: {} },
        reactions: { deleteMany: {} },
      },
      include: messageInclude,
    }),
    prisma.messageBookmark.deleteMany({ where: { messageId } }),
  ]);
  return updated;
}

const searchConversationSummary = {
  select: {
    id: true,
    type: true,
    name: true,
    members: {
      select: { userId: true, user: { select: publicUserSelect } },
      orderBy: { joinedAt: 'asc' as const },
    },
  },
} satisfies Prisma.MessageInclude['conversation'];

export async function searchConversationMessages(
  conversationId: string,
  userId: string,
  query: string,
) {
  await requireMember(conversationId, userId);
  return prisma.message.findMany({
    where: {
      conversationId,
      deletedAt: null,
      type: { not: 'SYSTEM' },
      content: { contains: query, mode: 'insensitive' },
    },
    include: messageInclude,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: 50,
  });
}

export async function searchUserMessages(userId: string, query: string) {
  return prisma.message.findMany({
    where: {
      deletedAt: null,
      type: { not: 'SYSTEM' },
      content: { contains: query, mode: 'insensitive' },
      conversation: { members: { some: { userId } } },
    },
    include: { ...messageInclude, conversation: searchConversationSummary },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: 50,
  });
}

export async function addBookmark(messageId: string, userId: string) {
  const message = await prisma.message.findFirst({
    where: { id: messageId, deletedAt: null },
    select: { conversationId: true },
  });
  if (!message) throw new AppError(404, 'MESSAGE_NOT_FOUND', 'Message not found');
  await requireMember(message.conversationId, userId);
  await prisma.messageBookmark.upsert({
    where: { userId_messageId: { userId, messageId } },
    create: { userId, messageId },
    update: {},
  });
  return { messageId, bookmarked: true };
}

export async function removeBookmark(messageId: string, userId: string) {
  await prisma.messageBookmark.deleteMany({ where: { messageId, userId } });
  return { messageId, bookmarked: false };
}

export async function listBookmarkIds(userId: string) {
  const rows = await prisma.messageBookmark.findMany({
    where: { userId },
    select: { messageId: true },
  });
  return { messageIds: rows.map((row) => row.messageId) };
}

export async function listBookmarks(userId: string) {
  const rows = await prisma.messageBookmark.findMany({
    where: {
      userId,
      message: {
        deletedAt: null,
        conversation: { members: { some: { userId } } },
      },
    },
    orderBy: { createdAt: 'desc' },
    take: 200,
    select: {
      createdAt: true,
      message: { include: { ...messageInclude, conversation: searchConversationSummary } },
    },
  });
  return {
    messages: rows.map(({ createdAt, message }) => ({
      ...message,
      bookmarkedAt: createdAt,
    })),
  };
}

export async function addReaction(messageId: string, userId: string, emoji: string) {
  const message = await prisma.message.findUnique({
    where: { id: messageId },
    select: { conversationId: true, deletedAt: true },
  });
  if (!message) throw new AppError(404, 'MESSAGE_NOT_FOUND', 'Message not found');
  await requireMember(message.conversationId, userId);
  if (message.deletedAt)
    throw new AppError(409, 'MESSAGE_DELETED', 'Cannot react to a deleted message');

  await prisma.messageReaction.upsert({
    where: { messageId_userId_emoji: { messageId, userId, emoji } },
    create: { messageId, userId, emoji },
    update: {},
  });

  const reactions = await prisma.messageReaction.findMany({
    where: { messageId },
    select: reactionSelect,
    orderBy: { createdAt: 'asc' },
  });
  return { conversationId: message.conversationId, messageId, reactions };
}

export async function removeReaction(messageId: string, userId: string, emoji: string) {
  const message = await prisma.message.findUnique({
    where: { id: messageId },
    select: { conversationId: true },
  });
  if (!message) throw new AppError(404, 'MESSAGE_NOT_FOUND', 'Message not found');
  await requireMember(message.conversationId, userId);

  await prisma.messageReaction.deleteMany({
    where: { messageId, userId, emoji },
  });

  const reactions = await prisma.messageReaction.findMany({
    where: { messageId },
    select: reactionSelect,
    orderBy: { createdAt: 'asc' },
  });
  return { conversationId: message.conversationId, messageId, reactions };
}

export async function markDelivered(messageId: string, userId: string, conversationId: string) {
  await requireMember(conversationId, userId);
  const receipt = await prisma.messageReceipt.findUnique({
    where: { messageId_userId: { messageId, userId } },
    include: { message: { select: { conversationId: true } } },
  });
  if (!receipt || receipt.message.conversationId !== conversationId)
    throw new AppError(403, 'INVALID_RECEIPT', 'No delivery receipt exists for this user');
  return prisma.messageReceipt.update({
    where: { messageId_userId: { messageId, userId } },
    data: { deliveredAt: receipt.deliveredAt ?? new Date() },
  });
}

export async function markRead(conversationId: string, messageId: string, userId: string) {
  await requireMember(conversationId, userId);
  const target = await prisma.message.findFirst({
    where: { id: messageId, conversationId },
    select: { createdAt: true, id: true },
  });
  if (!target) throw new AppError(404, 'MESSAGE_NOT_FOUND', 'Message not found');
  const readAt = new Date();
  await prisma.$transaction([
    prisma.messageReceipt.updateMany({
      where: {
        userId,
        readAt: null,
        message: {
          conversationId,
          OR: [
            { createdAt: { lt: target.createdAt } },
            { createdAt: target.createdAt, id: { lte: target.id } },
          ],
        },
      },
      data: { deliveredAt: readAt, readAt },
    }),
    prisma.$executeRaw`UPDATE "ConversationMember" SET "lastReadMessageId" = ${messageId}::uuid
      WHERE "conversationId" = ${conversationId}::uuid AND "userId" = ${userId}::uuid
      AND ("lastReadMessageId" IS NULL OR
        (SELECT ("createdAt", "id") FROM "Message" WHERE "id" = "ConversationMember"."lastReadMessageId") <
        (SELECT ("createdAt", "id") FROM "Message" WHERE "id" = ${messageId}::uuid))`,
  ]);
  return { conversationId, messageId, userId, readAt };
}
