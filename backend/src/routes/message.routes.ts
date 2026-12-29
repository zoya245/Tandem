import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { searchLimiter } from '../middleware/rate-limit.js';
import { conversationRoom, realtime } from '../realtime/emitter.js';
import {
  addBookmark,
  addReaction,
  deleteMessage,
  editMessage,
  listBookmarkIds,
  listBookmarks,
  removeBookmark,
  removeReaction,
  searchUserMessages,
} from '../services/message.service.js';
import { asyncHandler } from '../utils/async-handler.js';
import {
  editMessageSchema,
  messageSearchQuerySchema,
  reactionEmojiSchema,
  reactionSchema,
} from '../validators/messages.js';

export const messageRouter = Router();
messageRouter.use(requireAuth);

messageRouter.get(
  '/search',
  searchLimiter,
  asyncHandler(async (req, res) => {
    const { q } = messageSearchQuerySchema.parse(req.query);
    const messages = await searchUserMessages(req.user!.id, q);
    res.json({ messages });
  }),
);

messageRouter.get(
  '/bookmarks',
  asyncHandler(async (req, res) => {
    res.json(await listBookmarks(req.user!.id));
  }),
);

messageRouter.get(
  '/bookmarks/ids',
  asyncHandler(async (req, res) => {
    res.json(await listBookmarkIds(req.user!.id));
  }),
);

messageRouter.put(
  '/:id/bookmark',
  asyncHandler(async (req, res) => {
    res.json(await addBookmark(req.params.id!, req.user!.id));
  }),
);

messageRouter.delete(
  '/:id/bookmark',
  asyncHandler(async (req, res) => {
    res.json(await removeBookmark(req.params.id!, req.user!.id));
  }),
);

messageRouter.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const { content } = editMessageSchema.parse(req.body);
    const message = await editMessage(req.params.id!, req.user!.id, content);
    realtime()?.to(conversationRoom(message.conversationId)).emit('message:edited', message);
    res.json({ message });
  }),
);

messageRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const message = await deleteMessage(req.params.id!, req.user!.id);
    realtime()?.to(conversationRoom(message.conversationId)).emit('message:deleted', message);
    res.status(204).end();
  }),
);

messageRouter.post(
  '/:id/reactions',
  asyncHandler(async (req, res) => {
    const { emoji } = reactionSchema.parse(req.body);
    const result = await addReaction(req.params.id!, req.user!.id, emoji);
    realtime()?.to(conversationRoom(result.conversationId)).emit('message:reaction', result);
    res.status(201).json(result);
  }),
);

messageRouter.delete(
  '/:id/reactions/:emoji',
  asyncHandler(async (req, res) => {
    const emoji = reactionEmojiSchema.parse(decodeURIComponent(req.params.emoji!));
    const result = await removeReaction(req.params.id!, req.user!.id, emoji);
    realtime()?.to(conversationRoom(result.conversationId)).emit('message:reaction', result);
    res.json(result);
  }),
);
