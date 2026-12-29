import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
  type DragEvent,
  type FormEvent,
} from 'react';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Bell,
  BellOff,
  Bookmark,
  Check,
  CheckCheck,
  Copy,
  CornerUpLeft,
  FileText,
  Forward,
  Info,
  LoaderCircle,
  Paperclip,
  Pencil,
  Pin,
  PinOff,
  RotateCcw,
  Search,
  Send,
  Smile,
  SmilePlus,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../contexts/AuthContext';
import { usePresence, useSocket } from '../contexts/SocketContext';
import { api } from '../lib/api';
import {
  ACCEPT_ATTRIBUTE,
  MAX_ATTACHMENTS_PER_MESSAGE,
  fileTypeLabel,
  isImageMimeType,
  uploadAttachmentWithProgress,
  validateAttachmentFile,
} from '../lib/attachments';
import { QUICK_REACTIONS } from '../lib/emojis';
import {
  conversationName,
  dateLabel,
  formatFileSize,
  isSameDay,
  messageTime,
  relativeTime,
} from '../lib/format';
import type { Conversation, Message, MessageReaction, Receipt } from '../types';
import { AttachmentView } from './AttachmentView';
import { Avatar } from './Avatar';
import { ConversationDetails } from './ConversationDetails';
import { EmojiPicker } from './EmojiPicker';
import { ForwardMessageModal } from './ForwardMessageModal';
import { MessageReactions } from './MessageReactions';

type PendingMessage = Message & { pending: true; failed?: boolean };
type SendAck =
  | { ok: true; clientMessageId: string; message: Message }
  | { ok: false; error: { code: string; message: string } };
type ReactionAck =
  | { ok: true; conversationId: string; messageId: string; reactions: MessageReaction[] }
  | { ok: false; error: { code: string; message: string } };

type DraftAttachment = {
  localId: string;
  file: File;
  fileName: string;
  mimeType: string;
  fileSize: number;
  previewUrl?: string;
  progress: number;
  status: 'uploading' | 'ready' | 'error';
  error?: string;
  storageKey?: string;
};

export function ChatPanel({
  conversationId,
  onBack,
}: {
  conversationId: string;
  onBack: () => void;
}) {
  const { user } = useAuth();
  const socket = useSocket();
  const { connected, onlineUsers } = usePresence();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const draftKey = `tandem:draft:${conversationId}`;
  const [draft, setDraft] = useState(() => localStorage.getItem(draftKey) ?? '');
  const [liveMessages, setLiveMessages] = useState<Message[]>([]);
  const [pending, setPending] = useState<PendingMessage[]>([]);
  const [typingUsers, setTypingUsers] = useState<Map<string, string>>(new Map());
  const [reply, setReply] = useState<Message | null>(null);
  const [editing, setEditing] = useState<Message | null>(null);
  const [details, setDetails] = useState(false);
  const [draftAttachments, setDraftAttachments] = useState<DraftAttachment[]>([]);
  const [dragging, setDragging] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [reactionPickerFor, setReactionPickerFor] = useState<string | null>(null);
  const [receiptUpdates, setReceiptUpdates] = useState<Map<string, Receipt[]>>(new Map());
  const [reactionUpdates, setReactionUpdates] = useState<Map<string, MessageReaction[]>>(new Map());
  const [deleting, setDeleting] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [highlighted, setHighlighted] = useState<string | null>(null);
  const [forwarding, setForwarding] = useState<Message | null>(null);
  const typingTimer = useRef<number>();
  const typingExpiry = useRef<Map<string, number>>(new Map());
  const listRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const lastRead = useRef('');
  const lastTyping = useRef(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const messageLookup = useRef<Message[]>([]);
  const dragDepth = useRef(0);
  const abortControllers = useRef<Map<string, AbortController>>(new Map());

  const capabilities = useQuery({
    queryKey: ['capabilities'],
    queryFn: () => api<{ attachmentsEnabled: boolean }>('/api/config'),
  });

  const conversation = useQuery({
    queryKey: ['conversation', conversationId],
    queryFn: () => api<{ conversation: Conversation }>(`/api/conversations/${conversationId}`),
  });
  const history = useInfiniteQuery({
    queryKey: ['messages', conversationId],
    queryFn: ({ pageParam }) =>
      api<{ messages: Message[]; nextCursor: string | null }>(
        `/api/conversations/${conversationId}/messages?limit=50${pageParam ? `&cursor=${pageParam}` : ''}`,
      ),
    initialPageParam: '' as string,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    refetchInterval: connected ? false : 5_000,
  });
  const bookmarks = useQuery({
    queryKey: ['bookmark-ids'],
    queryFn: () => api<{ messageIds: string[] }>('/api/messages/bookmarks/ids'),
  });
  const searchResults = useQuery({
    queryKey: ['message-search', conversationId, searchQuery.trim()],
    queryFn: () =>
      api<{ messages: Message[] }>(
        `/api/conversations/${conversationId}/messages/search?q=${encodeURIComponent(searchQuery.trim())}`,
      ),
    enabled: searchOpen && searchQuery.trim().length > 0,
  });
  const bookmarkedIds = useMemo(
    () => new Set(bookmarks.data?.messageIds ?? []),
    [bookmarks.data?.messageIds],
  );

  const preferences = useMutation({
    mutationFn: (input: { pinned?: boolean; muted?: boolean; archived?: boolean }) =>
      api<{ conversation: Conversation }>(`/api/conversations/${conversationId}/preferences`, {
        method: 'PATCH',
        body: JSON.stringify(input),
      }),
    onSuccess: ({ conversation: updated }, input) => {
      queryClient.setQueryData(['conversation', conversationId], { conversation: updated });
      void queryClient.invalidateQueries({ queryKey: ['conversations'] });
      if (input.archived) {
        toast.success('Conversation archived');
        onBack();
      } else if (input.pinned !== undefined)
        toast.success(input.pinned ? 'Conversation pinned' : 'Conversation unpinned');
      else toast.success(input.muted ? 'Conversation muted' : 'Conversation unmuted');
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const jumpTo = useCallback((messageId: string) => {
    setHighlighted(messageId);
    requestAnimationFrame(() => {
      document.getElementById(`message-${messageId}`)?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    });
  }, []);

  const focusedMessage = searchParams.get('message');
  useEffect(() => {
    if (!focusedMessage) return;
    jumpTo(focusedMessage);
    const timer = window.setTimeout(() => jumpTo(focusedMessage), 500);
    return () => clearTimeout(timer);
  }, [focusedMessage, history.isSuccess, jumpTo]);

  async function toggleBookmark(message: Message) {
    const saved = bookmarkedIds.has(message.id);
    try {
      const result = await api<{ messageId: string; bookmarked: boolean }>(
        `/api/messages/${message.id}/bookmark`,
        { method: saved ? 'DELETE' : 'PUT' },
      );
      queryClient.setQueryData<{ messageIds: string[] }>(['bookmark-ids'], (current) => {
        const ids = new Set(current?.messageIds ?? []);
        if (result.bookmarked) ids.add(result.messageId);
        else ids.delete(result.messageId);
        return { messageIds: [...ids] };
      });
      void queryClient.invalidateQueries({ queryKey: ['bookmarks'] });
      toast.success(result.bookmarked ? 'Saved message' : 'Removed from saved');
    } catch (error) {
      toast.error((error as Error).message);
    }
  }

  async function copyMessage(message: Message) {
    try {
      await navigator.clipboard.writeText(message.content);
      toast.success('Copied to clipboard');
    } catch {
      toast.error('Could not copy this message');
    }
  }

  // Revoke any object URLs and abort in-flight uploads on unmount
  useEffect(() => {
    const controllers = abortControllers.current;
    return () => {
      controllers.forEach((controller) => controller.abort());
      controllers.clear();
    };
  }, []);

  // Auto-resize composer textarea cleanly
  useEffect(() => {
    const el = composerRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 144)}px`;
  }, [draft]);

  const markRead = useCallback(
    (message: Message) => {
      if (
        message.type === 'SYSTEM' ||
        document.visibilityState !== 'visible' ||
        lastRead.current === message.id
      )
        return;
      lastRead.current = message.id;
      const done = (result: { ok: boolean }) => {
        if (!result?.ok) lastRead.current = '';
        void queryClient.invalidateQueries({ queryKey: ['conversations'] });
      };
      if (socket?.connected)
        socket.emit('message:read', { conversationId, messageId: message.id }, done);
      else
        void api(`/api/conversations/${conversationId}/read`, {
          method: 'POST',
          body: JSON.stringify({ messageId: message.id }),
        })
          .then(() => done({ ok: true }))
          .catch(() => done({ ok: false }));
    },
    [socket, conversationId, queryClient],
  );

  useEffect(() => {
    if (!socket) return;
    const onNew = (payload: { clientMessageId: string; message: Message }) => {
      if (payload.message.conversationId !== conversationId) {
        void queryClient.invalidateQueries({ queryKey: ['conversations'] });
        return;
      }
      setPending((items) =>
        items.filter((item) => item.clientMessageId !== payload.clientMessageId),
      );
      setLiveMessages((items) =>
        items.some((item) => item.id === payload.message.id) ? items : [...items, payload.message],
      );
    };
    const update = (message: Message) => {
      if (message.conversationId !== conversationId) return;
      setLiveMessages((items) =>
        items.some((item) => item.id === message.id)
          ? items.map((item) => (item.id === message.id ? message : item))
          : [...items, message],
      );
      if (message.deletedAt) {
        setReactionUpdates((prior) => {
          const next = new Map(prior);
          next.set(message.id, []);
          return next;
        });
      }
      void queryClient.invalidateQueries({ queryKey: ['messages', conversationId] });
    };
    const onReaction = (payload: {
      conversationId: string;
      messageId: string;
      reactions: MessageReaction[];
    }) => {
      if (payload.conversationId !== conversationId) return;
      setReactionUpdates((prior) => new Map(prior).set(payload.messageId, payload.reactions));
    };
    const onTyping = (payload: { conversationId: string; userId: string; username: string }) => {
      if (payload.conversationId !== conversationId || payload.userId === user?.id) return;
      setTypingUsers((current) => new Map(current).set(payload.userId, payload.username));
      const old = typingExpiry.current.get(payload.userId);
      if (old) clearTimeout(old);
      typingExpiry.current.set(
        payload.userId,
        window.setTimeout(
          () =>
            setTypingUsers((current) => {
              const next = new Map(current);
              next.delete(payload.userId);
              return next;
            }),
          6_000,
        ),
      );
    };
    const stopTyping = (payload: { conversationId: string; userId: string }) => {
      if (payload.conversationId === conversationId)
        setTypingUsers((current) => {
          const next = new Map(current);
          next.delete(payload.userId);
          return next;
        });
    };
    const receipt = (payload: {
      messageId: string;
      userId: string;
      deliveredAt?: string;
      readAt?: string;
      conversationId?: string;
    }) => {
      if (payload.conversationId && payload.conversationId !== conversationId) return;
      const all = messageLookup.current;
      const target = all.find((message) => message.id === payload.messageId);
      const affected = all.filter(
        (message) =>
          message.id === payload.messageId ||
          (payload.readAt &&
            target &&
            (message.createdAt < target.createdAt ||
              (message.createdAt === target.createdAt && message.id <= target.id))),
      );
      setReceiptUpdates((prior) => {
        const next = new Map(prior);
        for (const message of affected)
          next.set(
            message.id,
            (next.get(message.id) ?? message.receipts).map((r) =>
              r.userId === payload.userId
                ? {
                    ...r,
                    deliveredAt: r.deliveredAt ?? payload.deliveredAt ?? payload.readAt ?? null,
                    readAt: payload.readAt ?? r.readAt,
                  }
                : r,
            ),
          );
        return next;
      });
    };
    socket.on('message:new', onNew);
    socket.on('message:edited', update);
    socket.on('message:deleted', update);
    socket.on('message:reaction', onReaction);
    socket.on('typing:start', onTyping);
    socket.on('typing:stop', stopTyping);
    socket.on('message:delivered', receipt);
    socket.on('message:read', receipt);
    return () => {
      socket.off('message:new', onNew);
      socket.off('message:edited', update);
      socket.off('message:deleted', update);
      socket.off('message:reaction', onReaction);
      socket.off('typing:start', onTyping);
      socket.off('typing:stop', stopTyping);
      socket.off('message:delivered', receipt);
      socket.off('message:read', receipt);
    };
  }, [socket, conversationId, user?.id, queryClient]);

  useEffect(() => {
    const timers = typingExpiry.current;
    return () => {
      timers.forEach(clearTimeout);
      clearTimeout(typingTimer.current);
      socket?.emit('typing:stop', { conversationId });
    };
  }, [socket, conversationId]);

  const stored = useMemo(() => {
    const pages = history.data?.pages ? [...history.data.pages].reverse() : [];
    const all = [...pages.flatMap((page) => page.messages), ...liveMessages];
    return [
      ...new Map(
        all.map((message) => [
          message.id,
          {
            ...message,
            receipts: receiptUpdates.get(message.id) ?? message.receipts,
            reactions: reactionUpdates.get(message.id) ?? message.reactions ?? [],
          },
        ]),
      ).values(),
    ].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
  }, [history.data?.pages, liveMessages, receiptUpdates, reactionUpdates]);
  messageLookup.current = stored;
  const messages = [...stored, ...pending];

  const newestMessage = stored.at(-1);
  useEffect(() => {
    const read = () => {
      if (newestMessage) markRead(newestMessage);
    };
    read();
    document.addEventListener('visibilitychange', read);
    return () => document.removeEventListener('visibilitychange', read);
  }, [newestMessage, markRead, connected]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [conversationId, history.isSuccess]);

  useEffect(() => {
    if (pending.length || liveMessages.length)
      listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [pending.length, liveMessages.length]);

  const readyUploads = draftAttachments.filter(
    (item): item is DraftAttachment & { storageKey: string } =>
      item.status === 'ready' && Boolean(item.storageKey),
  );
  const uploading = draftAttachments.some((item) => item.status === 'uploading');

  async function transmit(
    message: PendingMessage,
    attachments: Array<{
      fileName: string;
      mimeType: string;
      fileSize: number;
      storageKey: string;
    }> = [],
  ) {
    const input = {
      conversationId,
      clientMessageId: message.clientMessageId,
      content: message.content,
      type: message.type,
      replyToMessageId: message.replyToMessageId,
      attachments,
    };
    try {
      let response: SendAck;
      if (socket?.connected) {
        try {
          response = (await socket.timeout(5_000).emitWithAck('message:send', input)) as SendAck;
        } catch {
          response = {
            ok: true,
            ...(await api<{ clientMessageId: string; message: Message }>(
              `/api/conversations/${conversationId}/messages`,
              { method: 'POST', body: JSON.stringify(input) },
            )),
          };
        }
      } else
        response = {
          ok: true,
          ...(await api<{ clientMessageId: string; message: Message }>(
            `/api/conversations/${conversationId}/messages`,
            { method: 'POST', body: JSON.stringify(input) },
          )),
        };
      if (!response.ok) throw new Error(response.error.message);
      const saved = response.message;
      setPending((items) =>
        items.filter((item) => item.clientMessageId !== message.clientMessageId),
      );
      setLiveMessages((items) =>
        items.some((item) => item.id === saved.id) ? items : [...items, saved],
      );
      void queryClient.invalidateQueries({ queryKey: ['conversations'] });
    } catch (error) {
      setPending((items) =>
        items.map((item) => (item.id === message.id ? { ...item, failed: true } : item)),
      );
      toast.error(
        error instanceof Error
          ? error.message
          : 'Message not confirmed. Retry to send the same ID.',
      );
    }
  }

  async function toggleReaction(messageId: string, emoji: string, alreadyReacted: boolean) {
    if (!user) return;
    setReactionPickerFor(null);
    const eventName = alreadyReacted ? 'reaction:remove' : 'reaction:add';
    try {
      let response: ReactionAck;
      if (socket?.connected) {
        try {
          response = (await socket
            .timeout(5_000)
            .emitWithAck(eventName, { messageId, emoji })) as ReactionAck;
        } catch {
          const rest = await api<{
            conversationId: string;
            messageId: string;
            reactions: MessageReaction[];
          }>(
            alreadyReacted
              ? `/api/messages/${messageId}/reactions/${encodeURIComponent(emoji)}`
              : `/api/messages/${messageId}/reactions`,
            alreadyReacted
              ? { method: 'DELETE' }
              : { method: 'POST', body: JSON.stringify({ emoji }) },
          );
          response = { ok: true, ...rest };
        }
      } else {
        const rest = await api<{
          conversationId: string;
          messageId: string;
          reactions: MessageReaction[];
        }>(
          alreadyReacted
            ? `/api/messages/${messageId}/reactions/${encodeURIComponent(emoji)}`
            : `/api/messages/${messageId}/reactions`,
          alreadyReacted
            ? { method: 'DELETE' }
            : { method: 'POST', body: JSON.stringify({ emoji }) },
        );
        response = { ok: true, ...rest };
      }
      if (!response.ok) throw new Error(response.error.message);
      setReactionUpdates((prior) => new Map(prior).set(messageId, response.reactions));
    } catch (error) {
      toast.error((error as Error).message || 'Could not update reaction');
    }
  }

  function insertEmoji(emoji: string) {
    const textarea = composerRef.current;
    if (!textarea) {
      draftChanged(`${draft}${emoji}`);
      return;
    }
    const start = textarea.selectionStart ?? draft.length;
    const end = textarea.selectionEnd ?? draft.length;
    const next = `${draft.slice(0, start)}${emoji}${draft.slice(end)}`;
    draftChanged(next);
    requestAnimationFrame(() => {
      textarea.focus();
      const cursor = start + emoji.length;
      textarea.setSelectionRange(cursor, cursor);
    });
  }

  async function send(event: FormEvent) {
    event.preventDefault();
    if (uploading) return;
    const uploadsPayload = readyUploads.map(
      ({ fileName, mimeType, fileSize, storageKey }) => ({
        fileName,
        mimeType,
        fileSize,
        storageKey,
      }),
    );
    const content = draft.trim() || uploadsPayload.map((file) => file.fileName).join(', ');
    if (!content || !user) return;
    setEmojiOpen(false);
    if (editing) {
      try {
        const { message } = await api<{ message: Message }>(`/api/messages/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ content }),
        });
        setLiveMessages((items) => [...items.filter((item) => item.id !== message.id), message]);
        setEditing(null);
        setDraft('');
        localStorage.removeItem(draftKey);
      } catch (error) {
        toast.error((error as Error).message);
      }
      return;
    }
    const clientMessageId = crypto.randomUUID();
    const messageType: Message['type'] = uploadsPayload.length
      ? uploadsPayload.every((file) => isImageMimeType(file.mimeType))
        ? 'IMAGE'
        : 'FILE'
      : 'TEXT';
    const optimistic: PendingMessage = {
      id: clientMessageId,
      clientMessageId,
      conversationId,
      senderId: user.id,
      sender: user,
      content,
      type: messageType,
      replyToMessageId: reply?.id ?? null,
      replyTo: reply ? { id: reply.id, content: reply.content, sender: reply.sender } : null,
      receipts: [],
      reactions: [],
      attachments: uploadsPayload.map((file) => ({ ...file, id: file.storageKey })),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      deletedAt: null,
      pending: true,
    };
    // Release preview URLs after queuing send
    for (const attachment of draftAttachments) {
      if (attachment.previewUrl) URL.revokeObjectURL(attachment.previewUrl);
    }
    setDraft('');
    localStorage.removeItem(draftKey);
    setReply(null);
    setDraftAttachments([]);
    setPending((items) => [...items, optimistic]);
    socket?.emit('typing:stop', { conversationId });
    await transmit(optimistic, uploadsPayload);
  }

  function draftChanged(value: string) {
    setDraft(value);
    if (value) localStorage.setItem(draftKey, value);
    else localStorage.removeItem(draftKey);
    if (!socket) return;
    if (Date.now() - lastTyping.current > 1_000) {
      socket.emit('typing:start', { conversationId });
      lastTyping.current = Date.now();
    }
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = window.setTimeout(
      () => socket.emit('typing:stop', { conversationId }),
      2_000,
    );
  }

  async function startUpload(entry: DraftAttachment) {
    const controller = new AbortController();
    abortControllers.current.set(entry.localId, controller);
    try {
      const result = await uploadAttachmentWithProgress(
        entry.file,
        (percent) => {
          setDraftAttachments((items) =>
            items.map((item) =>
              item.localId === entry.localId ? { ...item, progress: percent } : item,
            ),
          );
        },
        controller.signal,
      );
      setDraftAttachments((items) =>
        items.map((item) =>
          item.localId === entry.localId
            ? { ...item, progress: 100, status: 'ready', storageKey: result.storageKey }
            : item,
        ),
      );
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      const message = error instanceof Error ? error.message : 'Upload failed';
      setDraftAttachments((items) =>
        items.map((item) =>
          item.localId === entry.localId ? { ...item, status: 'error', error: message } : item,
        ),
      );
      toast.error(message);
    } finally {
      abortControllers.current.delete(entry.localId);
    }
  }

  function queueFiles(fileList: FileList | File[]) {
    if (!capabilities.data?.attachmentsEnabled) {
      toast.error('Attachments are not configured on this server.');
      return;
    }
    if (editing) {
      toast.error('Finish editing your message before attaching files.');
      return;
    }
    const incoming = Array.from(fileList);
    if (!incoming.length) return;
    const remaining = MAX_ATTACHMENTS_PER_MESSAGE - draftAttachments.length;
    if (remaining <= 0) {
      toast.error(`Maximum ${MAX_ATTACHMENTS_PER_MESSAGE} files per message`);
      return;
    }
    const slice = incoming.slice(0, remaining);
    if (incoming.length > remaining) {
      toast.error(`Only ${remaining} more file(s) could be added (max ${MAX_ATTACHMENTS_PER_MESSAGE}).`);
    }
    const added: DraftAttachment[] = [];
    for (const file of slice) {
      const validationError = validateAttachmentFile(file);
      if (validationError) {
        toast.error(validationError);
        continue;
      }
      added.push({
        localId: crypto.randomUUID(),
        file,
        fileName: file.name,
        mimeType: file.type,
        fileSize: file.size,
        previewUrl: isImageMimeType(file.type) ? URL.createObjectURL(file) : undefined,
        progress: 0,
        status: 'uploading',
      });
    }
    if (!added.length) return;
    setDraftAttachments((items) => [...items, ...added]);
    for (const entry of added) void startUpload(entry);
    if (fileRef.current) fileRef.current.value = '';
  }

  function removeDraftAttachment(localId: string) {
    abortControllers.current.get(localId)?.abort();
    abortControllers.current.delete(localId);
    setDraftAttachments((items) => {
      const target = items.find((item) => item.localId === localId);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return items.filter((item) => item.localId !== localId);
    });
  }

  function retryDraftAttachment(localId: string) {
    const target = draftAttachments.find((item) => item.localId === localId);
    if (!target) return;
    const updated: DraftAttachment = { ...target, status: 'uploading', progress: 0, error: undefined };
    setDraftAttachments((items) => items.map((item) => (item.localId === localId ? updated : item)));
    void startUpload(updated);
  }

  function handlePaste(event: ClipboardEvent<HTMLTextAreaElement>) {
    const files = Array.from(event.clipboardData.files);
    if (files.length > 0 && capabilities.data?.attachmentsEnabled) {
      event.preventDefault();
      queueFiles(files);
    }
  }

  function handleDragEnter(event: DragEvent<HTMLElement>) {
    if (!event.dataTransfer.types.includes('Files')) return;
    event.preventDefault();
    dragDepth.current += 1;
    setDragging(true);
  }

  function handleDragLeave(event: DragEvent<HTMLElement>) {
    if (!event.dataTransfer.types.includes('Files')) return;
    event.preventDefault();
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setDragging(false);
  }

  function handleDrop(event: DragEvent<HTMLElement>) {
    if (!event.dataTransfer.files?.length) return;
    event.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    queueFiles(event.dataTransfer.files);
  }

  async function remove(message: Message) {
    if (deleting !== message.id) {
      setDeleting(message.id);
      return;
    }
    try {
      await api(`/api/messages/${message.id}`, { method: 'DELETE' });
      setDeleting(null);
      await history.refetch();
      setLiveMessages((items) => items.filter((item) => item.id !== message.id));
    } catch (error) {
      toast.error((error as Error).message);
    }
  }

  if (conversation.isLoading)
    return (
      <div className="grid flex-1 place-items-center bg-ink text-mist">
        <div className="flex flex-col items-center gap-3">
          <LoaderCircle className="animate-spin text-signal" size={24} />
          <p className="text-xs">Loading conversation…</p>
        </div>
      </div>
    );
  if (!user || !conversation.data)
    return (
      <div className="grid flex-1 place-items-center bg-ink p-8 text-center">
        <div className="max-w-xs">
          <AlertCircle className="mx-auto text-flare" size={28} />
          <p className="mt-3 text-sm font-semibold text-foreground">
            This conversation is unavailable.
          </p>
          <p className="mt-1 text-xs text-mist">It may have been deleted or you no longer have access.</p>
          <button
            type="button"
            onClick={onBack}
            className="mt-4 rounded-xl border border-line bg-panel px-4 py-2 text-xs font-semibold text-foreground hover:bg-elevated"
          >
            Back to messages
          </button>
        </div>
      </div>
    );

  const item = conversation.data.conversation;
  const other =
    item.type === 'DIRECT'
      ? item.members.find((member) => member.userId !== user.id)?.user
      : undefined;
  const online = other ? onlineUsers.has(other.id) : false;
  const activeGroupOnline = item.members.filter(
    (member) => member.userId === user.id || onlineUsers.has(member.userId),
  ).length;

  return (
    <section
      onDragEnter={handleDragEnter}
      onDragOver={(event) => {
        if (event.dataTransfer.types.includes('Files')) event.preventDefault();
      }}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="relative flex min-w-0 flex-1 flex-col bg-ink transition-colors"
    >
      {dragging && (
        <div className="pointer-events-none absolute inset-3 z-40 grid place-items-center rounded-3xl border-2 border-dashed border-signal bg-panel/90 backdrop-blur-sm">
          <div className="text-center">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-signal-soft text-signal">
              <Upload size={26} />
            </span>
            <p className="mt-3 font-display text-lg font-bold text-foreground">
              Drop files to attach
            </p>
            <p className="mt-1 text-xs text-mist">
              Images, PDF, TXT, CSV, Office docs, ZIP · up to 10 MB each
            </p>
          </div>
        </div>
      )}

      <header className="flex h-[74px] shrink-0 items-center gap-3 border-b border-line bg-surface/85 px-4 backdrop-blur-md sm:px-6">
        <button
          type="button"
          onClick={onBack}
          className="grid h-9 w-9 place-items-center rounded-xl text-mist transition hover:bg-[var(--bg-hover)] hover:text-foreground md:hidden"
        >
          <ArrowLeft size={20} />
          <span className="sr-only">Back to conversations</span>
        </button>
        <button
          type="button"
          onClick={() => setDetails(true)}
          className="flex min-w-0 flex-1 items-center gap-3 rounded-xl py-1 text-left transition hover:opacity-90"
        >
          {other ? (
            <Avatar user={other} online={online} />
          ) : (
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-line bg-[var(--bg-elevated)] text-signal">
              <Users size={19} />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <h2 className="truncate font-display text-[15px] font-bold text-foreground sm:text-base">
              {conversationName(item, user.id)}
            </h2>
            <p
              className={`mt-0.5 truncate text-xs ${
                online ? 'font-medium text-signal' : 'text-mist'
              }`}
            >
              {item.type === 'GROUP'
                ? `${item.members.length} members · ${activeGroupOnline} online`
                : online
                  ? 'Online now'
                  : `Last seen ${relativeTime(other?.lastSeenAt ?? null)}`}
            </p>
          </div>
        </button>
        {!connected && (
          <span className="hidden items-center gap-1.5 rounded-full border border-flare/30 bg-flare-soft px-3 py-1 text-[11px] font-medium text-[var(--danger-text)] sm:inline-flex">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-flare" />
            Reconnecting · REST fallback
          </span>
        )}
        <button
          type="button"
          onClick={() => preferences.mutate({ pinned: !item.isPinned })}
          title={item.isPinned ? 'Unpin conversation' : 'Pin conversation'}
          aria-label={item.isPinned ? 'Unpin conversation' : 'Pin conversation'}
          disabled={preferences.isPending}
          className={`grid h-9 w-9 place-items-center rounded-xl transition hover:bg-[var(--bg-hover)] disabled:opacity-40 ${
            item.isPinned ? 'text-signal' : 'text-mist hover:text-foreground'
          }`}
        >
          {item.isPinned ? <PinOff size={18} /> : <Pin size={18} />}
        </button>
        <button
          type="button"
          onClick={() => preferences.mutate({ muted: !item.isMuted })}
          title={item.isMuted ? 'Unmute conversation' : 'Mute conversation'}
          aria-label={item.isMuted ? 'Unmute conversation' : 'Mute conversation'}
          disabled={preferences.isPending}
          className={`grid h-9 w-9 place-items-center rounded-xl transition hover:bg-[var(--bg-hover)] disabled:opacity-40 ${
            item.isMuted ? 'text-signal' : 'text-mist hover:text-foreground'
          }`}
        >
          {item.isMuted ? <BellOff size={18} /> : <Bell size={18} />}
        </button>
        <button
          type="button"
          onClick={() => {
            setSearchOpen((open) => !open);
            if (searchOpen) setSearchQuery('');
          }}
          title="Search in conversation"
          aria-label="Search in conversation"
          aria-expanded={searchOpen}
          className={`grid h-9 w-9 place-items-center rounded-xl transition hover:bg-[var(--bg-hover)] ${
            searchOpen ? 'bg-signal-soft text-signal' : 'text-mist hover:text-foreground'
          }`}
        >
          <Search size={18} />
        </button>
        <button
          type="button"
          onClick={() => setDetails(true)}
          title="Conversation details"
          className="grid h-9 w-9 place-items-center rounded-xl text-mist transition hover:bg-[var(--bg-hover)] hover:text-foreground"
        >
          <Info size={19} />
          <span className="sr-only">Conversation details</span>
        </button>
      </header>

      {searchOpen && (
        <div className="shrink-0 border-b border-line bg-surface/70 px-4 py-3 sm:px-6">
          <div className="mx-auto max-w-4xl">
            <label className="relative block">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mist"
                size={15}
              />
              <span className="sr-only">Search messages in this conversation</span>
              <input
                autoFocus
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search messages in this conversation"
                className="h-9 w-full rounded-xl border border-line bg-[var(--bg-input)] pl-9 pr-9 text-sm text-foreground outline-none placeholder:text-faint focus:border-signal/60"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Clear message search"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-md text-mist hover:text-foreground"
                >
                  <X size={13} />
                </button>
              )}
            </label>
            {searchQuery.trim().length > 0 && (
              <div className="mt-2 max-h-48 space-y-1 overflow-y-auto">
                {(searchResults.data?.messages ?? []).map((found) => (
                  <button
                    key={found.id}
                    type="button"
                    onClick={() => jumpTo(found.id)}
                    className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-1.5 text-left text-xs transition hover:bg-[var(--bg-hover)]"
                  >
                    <span className="min-w-0 truncate text-foreground">{found.content}</span>
                    <time className="shrink-0 font-mono text-[10px] text-faint">
                      {messageTime(found.createdAt)}
                    </time>
                  </button>
                ))}
                {!searchResults.isLoading &&
                  (searchResults.data?.messages ?? []).length === 0 && (
                    <p className="py-2 text-center text-xs text-mist">No matching messages.</p>
                  )}
              </div>
            )}
          </div>
        </div>
      )}

      <div
        ref={listRef}
        onScroll={(event) => {
          if (
            event.currentTarget.scrollTop < 80 &&
            history.hasNextPage &&
            !history.isFetchingNextPage
          ) {
            const element = event.currentTarget;
            const height = element.scrollHeight;
            const top = element.scrollTop;
            void history.fetchNextPage().then(() =>
              requestAnimationFrame(() => {
                element.scrollTop = top + element.scrollHeight - height;
              }),
            );
          }
        }}
        className="chat-scroll flex-1 overflow-y-auto px-4 py-6 sm:px-8"
      >
        <div className="mx-auto flex min-h-full max-w-4xl flex-col justify-end">
          {history.isFetchingNextPage && (
            <div className="mb-5 flex justify-center text-mist">
              <LoaderCircle className="animate-spin text-signal" size={18} />
            </div>
          )}
          {history.hasNextPage && (
            <button
              type="button"
              disabled={history.isFetchingNextPage}
              onClick={() => {
                const height = listRef.current?.scrollHeight ?? 0;
                void history.fetchNextPage().then(() =>
                  requestAnimationFrame(() => {
                    if (listRef.current)
                      listRef.current.scrollTop = listRef.current.scrollHeight - height;
                  }),
                );
              }}
              className="mx-auto mb-5 rounded-full border border-line bg-panel px-4 py-1.5 text-xs font-medium text-mist transition hover:border-[var(--border-accent)] hover:text-foreground"
            >
              Load older messages
            </button>
          )}
          {history.isError && (
            <p
              role="alert"
              className="my-5 rounded-xl border border-flare/30 bg-flare-soft px-4 py-3 text-center text-sm text-[var(--danger-text)]"
            >
              Could not load history.{' '}
              <button
                type="button"
                onClick={() => {
                  void history.refetch();
                }}
                className="font-semibold underline"
              >
                Retry
              </button>
            </p>
          )}
          {!history.isLoading && messages.length === 0 && (
            <div className="my-auto py-16 text-center">
              <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-line bg-panel text-signal">
                <Smile size={22} />
              </span>
              <p className="mt-3 text-sm font-semibold text-foreground">Say hello</p>
              <p className="mt-1 text-xs text-mist">
                Start the conversation with {conversationName(item, user.id)}.
              </p>
            </div>
          )}

          {messages.map((message, index) => {
            const mine = message.senderId === user.id;
            const pendingMessage = 'pending' in message ? (message as PendingMessage) : null;
            const previous = messages[index - 1];
            const showDate = !previous || !isSameDay(previous.createdAt, message.createdAt);
            const grouped =
              !showDate &&
              previous?.type !== 'SYSTEM' &&
              previous?.senderId === message.senderId &&
              new Date(message.createdAt).getTime() - new Date(previous.createdAt).getTime() <
                5 * 60_000;

            if (message.type === 'SYSTEM')
              return (
                <div key={message.id}>
                  {showDate && <DateSeparator value={message.createdAt} />}
                  <div className="my-4 text-center">
                    <span className="inline-block rounded-full border border-line bg-panel/70 px-3 py-1 font-mono text-[10px] uppercase tracking-[.14em] text-mist">
                      {message.content}
                    </span>
                  </div>
                </div>
              );

            const myReactions = new Set(
              (message.reactions ?? [])
                .filter((reaction) => reaction.userId === user.id)
                .map((reaction) => reaction.emoji),
            );
            const hasOnlyAttachments =
              !message.deletedAt &&
              message.attachments.length > 0 &&
              message.content === message.attachments.map((file) => file.fileName).join(', ');

            return (
              <div key={message.id} id={`message-${message.id}`}>
                {showDate && <DateSeparator value={message.createdAt} />}
                <article
                  className={`group/msg relative flex rounded-2xl ${grouped ? 'mt-1.5' : 'mt-5'} gap-2.5 ${
                    mine ? 'justify-end' : 'justify-start'
                  } ${highlighted === message.id ? 'bg-signal-soft ring-2 ring-signal' : ''}`}
                >
                  {!mine && !grouped && message.sender && (
                    <Avatar
                      user={message.sender}
                      size="sm"
                      online={onlineUsers.has(message.sender.id)}
                      className="mt-0.5"
                    />
                  )}
                  {!mine && grouped && <span className="w-8 shrink-0" />}

                  <div
                    className={`relative flex max-w-[82%] flex-col sm:max-w-[70%] ${
                      mine ? 'items-end' : 'items-start'
                    }`}
                  >
                    {!grouped && !mine && (
                      <span className="mb-1 px-1 text-xs font-semibold text-secondary">
                        {message.sender?.displayName ?? 'Former member'}
                      </span>
                    )}

                    {message.replyTo && (
                      <div
                        className={`mb-1 flex max-w-full items-center gap-2 rounded-lg border-l-2 border-signal bg-panel/70 px-2.5 py-1 text-xs text-mist ${
                          mine ? 'self-end' : 'self-start'
                        }`}
                      >
                        <CornerUpLeft size={12} className="shrink-0 text-signal" />
                        <span className="truncate">
                          {message.replyTo.sender && (
                            <strong className="mr-1 font-medium text-secondary">
                              {message.replyTo.sender.displayName}:
                            </strong>
                          )}
                          {message.replyTo.content || 'Message removed'}
                        </span>
                      </div>
                    )}

                    <div className="relative flex max-w-full flex-col">
                      {!hasOnlyAttachments && (
                        <div
                          className={`break-words whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-[14.5px] leading-6 shadow-bubble ${
                            message.deletedAt
                              ? 'border border-dashed border-line bg-transparent italic text-mist shadow-none'
                              : mine
                                ? 'rounded-br-md bg-bubble-out text-bubble-out-ink'
                                : 'rounded-bl-md border border-line bg-bubble-in text-foreground'
                          } ${pendingMessage && !pendingMessage.failed ? 'opacity-80' : ''}`}
                        >
                          {message.deletedAt ? 'Message removed' : message.content}
                        </div>
                      )}

                      {!pendingMessage &&
                        message.attachments.map((file) => (
                          <AttachmentView key={file.id} attachment={file} mine={mine} />
                        ))}

                      {pendingMessage &&
                        pendingMessage.attachments.map((file) => (
                          <div
                            key={file.id}
                            className="mt-1.5 flex items-center gap-2 rounded-xl border border-line bg-panel px-3 py-2 text-xs text-mist"
                          >
                            <FileText size={14} className="text-signal" />
                            <span className="truncate">{file.fileName}</span>
                            <span className="text-[10px]">{formatFileSize(file.fileSize)}</span>
                          </div>
                        ))}
                    </div>

                    {!message.deletedAt && !pendingMessage && (
                      <MessageReactions
                        reactions={message.reactions ?? []}
                        currentUserId={user.id}
                        mine={mine}
                        onToggle={(emoji, alreadyReacted) => {
                          void toggleReaction(message.id, emoji, alreadyReacted);
                        }}
                      />
                    )}

                    <div
                      className={`mt-1 flex items-center gap-1.5 px-1 font-mono text-[10px] text-faint ${
                        mine ? 'justify-end' : 'justify-start'
                      }`}
                    >
                      <time>{messageTime(message.createdAt)}</time>
                      {message.updatedAt !== message.createdAt && !message.deletedAt && (
                        <span className="italic">edited</span>
                      )}
                      {mine && <Status message={message} pending={pendingMessage} />}
                      {bookmarkedIds.has(message.id) && (
                        <Bookmark
                          size={11}
                          className="fill-current text-signal"
                          aria-label="Saved message"
                        />
                      )}
                    </div>

                    {!message.deletedAt && !pendingMessage && (
                      <div
                        className={`mt-1 flex flex-wrap items-center gap-0.5 rounded-xl border border-line bg-panel/95 p-0.5 shadow-sm backdrop-blur-sm transition sm:opacity-0 sm:group-hover/msg:opacity-100 sm:focus-within:opacity-100 ${
                          reactionPickerFor === message.id ? 'sm:opacity-100' : ''
                        }`}
                      >
                        {QUICK_REACTIONS.slice(0, 3).map((emoji) => (
                          <button
                            key={emoji}
                            type="button"
                            title={`React with ${emoji}`}
                            aria-label={`React with ${emoji}`}
                            onClick={() => {
                              void toggleReaction(message.id, emoji, myReactions.has(emoji));
                            }}
                            className={`grid h-7 w-7 place-items-center rounded-lg text-sm transition hover:scale-110 hover:bg-[var(--bg-hover)] ${
                              myReactions.has(emoji) ? 'bg-signal-soft' : ''
                            }`}
                          >
                            {emoji}
                          </button>
                        ))}
                        <div className="relative">
                          <button
                            type="button"
                            title="More reactions"
                            aria-label="Add reaction"
                            onClick={() =>
                              setReactionPickerFor((current) =>
                                current === message.id ? null : message.id,
                              )
                            }
                            className="grid h-7 w-7 place-items-center rounded-lg text-mist transition hover:bg-[var(--bg-hover)] hover:text-signal"
                          >
                            <SmilePlus size={14} />
                          </button>
                          {reactionPickerFor === message.id && (
                            <div
                              className={`animate-pop absolute bottom-full z-40 mb-1.5 ${
                                mine ? 'right-0' : 'left-0'
                              }`}
                            >
                              <div className="mb-1 flex items-center gap-0.5 rounded-full border border-line bg-panel p-1 shadow-popover">
                                {QUICK_REACTIONS.map((emoji) => (
                                  <button
                                    key={emoji}
                                    type="button"
                                    aria-label={`Quick react ${emoji}`}
                                    onClick={() => {
                                      void toggleReaction(
                                        message.id,
                                        emoji,
                                        myReactions.has(emoji),
                                      );
                                    }}
                                    className={`grid h-8 w-8 place-items-center rounded-full text-base transition hover:scale-110 hover:bg-[var(--bg-hover)] ${
                                      myReactions.has(emoji) ? 'bg-signal-soft' : ''
                                    }`}
                                  >
                                    {emoji}
                                  </button>
                                ))}
                              </div>
                              <div className="relative h-0">
                                <EmojiPicker
                                  align={mine ? 'right' : 'left'}
                                  title="Choose a reaction"
                                  onSelect={(emoji) => {
                                    void toggleReaction(message.id, emoji, myReactions.has(emoji));
                                  }}
                                  onClose={() => setReactionPickerFor(null)}
                                />
                              </div>
                            </div>
                          )}
                        </div>

                        <span className="mx-0.5 h-4 w-px bg-line" aria-hidden="true" />

                        <button
                          type="button"
                          aria-label={bookmarkedIds.has(message.id) ? 'Remove bookmark' : 'Bookmark message'}
                          title={bookmarkedIds.has(message.id) ? 'Remove bookmark' : 'Save message'}
                          onClick={() => {
                            void toggleBookmark(message);
                          }}
                          className={`grid h-7 w-7 place-items-center rounded-lg transition hover:bg-[var(--bg-hover)] ${
                            bookmarkedIds.has(message.id)
                              ? 'text-signal'
                              : 'text-mist hover:text-signal'
                          }`}
                        >
                          <Bookmark
                            size={13}
                            fill={bookmarkedIds.has(message.id) ? 'currentColor' : 'none'}
                          />
                        </button>
                        <button
                          type="button"
                          aria-label="Copy message"
                          title="Copy text"
                          onClick={() => {
                            void copyMessage(message);
                          }}
                          className="grid h-7 w-7 place-items-center rounded-lg text-mist transition hover:bg-[var(--bg-hover)] hover:text-signal"
                        >
                          <Copy size={13} />
                        </button>
                        <button
                          type="button"
                          aria-label="Forward message"
                          title="Forward"
                          onClick={() => setForwarding(message)}
                          className="grid h-7 w-7 place-items-center rounded-lg text-mist transition hover:bg-[var(--bg-hover)] hover:text-signal"
                        >
                          <Forward size={13} />
                        </button>

                        <span className="mx-0.5 h-4 w-px bg-line" aria-hidden="true" />

                        <button
                          type="button"
                          aria-label={`Reply to message: ${message.content.slice(0, 30)}`}
                          title="Reply"
                          onClick={() => {
                            setReply(message);
                            setEditing(null);
                            composerRef.current?.focus();
                          }}
                          className="grid h-7 w-7 place-items-center rounded-lg text-mist transition hover:bg-[var(--bg-hover)] hover:text-signal"
                        >
                          <CornerUpLeft size={13} />
                        </button>
                        {mine && (
                          <>
                            <button
                              type="button"
                              aria-label={`Edit message: ${message.content.slice(0, 30)}`}
                              title="Edit"
                              disabled={Date.now() - Date.parse(message.createdAt) > 15 * 60_000}
                              onClick={() => {
                                setEditing(message);
                                setDraft(message.content);
                                setReply(null);
                                composerRef.current?.focus();
                              }}
                              className="grid h-7 w-7 place-items-center rounded-lg text-mist transition hover:bg-[var(--bg-hover)] hover:text-signal disabled:opacity-30"
                            >
                              <Pencil size={13} />
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete message: ${message.content.slice(0, 30)}`}
                              title="Delete"
                              onClick={() => {
                                void remove(message);
                              }}
                              className="flex h-7 items-center justify-center rounded-lg px-1.5 text-mist transition hover:bg-flare-soft hover:text-flare"
                            >
                              {deleting === message.id ? (
                                <span className="text-[11px] font-semibold text-flare">
                                  Confirm delete
                                </span>
                              ) : (
                                <Trash2 size={13} />
                              )}
                            </button>
                            {deleting === message.id && (
                              <button
                                type="button"
                                onClick={() => setDeleting(null)}
                                className="px-1.5 text-[11px] font-medium text-mist hover:text-foreground"
                              >
                                Cancel
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    )}

                    {pendingMessage?.failed && (
                      <button
                        type="button"
                        onClick={() => {
                          setPending((items) =>
                            items.map((m) => (m.id === message.id ? { ...m, failed: false } : m)),
                          );
                          void transmit(
                            pendingMessage,
                            pendingMessage.attachments.map((file) => ({
                              ...file,
                              storageKey: file.id,
                            })),
                          );
                        }}
                        className="mt-1 inline-flex items-center gap-1 rounded-lg bg-flare-soft px-2.5 py-1 text-xs font-medium text-[var(--danger-text)] transition hover:opacity-85"
                      >
                        <RotateCcw size={12} />
                        Retry message
                      </button>
                    )}
                  </div>
                </article>
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex h-6 shrink-0 items-center px-5 text-xs text-signal sm:px-8">
        {typingUsers.size > 0 && (
          <div className="mx-auto flex w-full max-w-4xl items-center gap-2">
            <span className="inline-flex items-center gap-0.5" aria-hidden="true">
              <span className="typing-dot h-1.5 w-1.5 rounded-full bg-signal" />
              <span className="typing-dot h-1.5 w-1.5 rounded-full bg-signal" />
              <span className="typing-dot h-1.5 w-1.5 rounded-full bg-signal" />
            </span>
            <span>
              {[...typingUsers.values()].join(', ')} {typingUsers.size > 1 ? 'are' : 'is'} typing…
            </span>
          </div>
        )}
      </div>

      <form
        onSubmit={(event) => {
          void send(event);
        }}
        className="shrink-0 border-t border-line bg-surface/70 px-3 pb-3 pt-2.5 backdrop-blur-md sm:px-6 sm:pb-4"
      >
        {(reply || editing) && (
          <div className="animate-pop mx-auto mb-2 flex max-w-4xl items-center gap-2.5 rounded-xl border border-line border-l-2 border-l-signal bg-panel px-3 py-2 text-xs text-mist">
            <CornerUpLeft size={14} className="shrink-0 text-signal" />
            <span className="min-w-0 flex-1 truncate">
              <strong className="font-semibold text-foreground">
                {editing ? 'Editing' : `Replying to ${reply?.sender?.displayName ?? 'message'}`}
              </strong>{' '}
              · {(editing ?? reply)?.content}
            </span>
            <button
              type="button"
              aria-label="Cancel reply or edit"
              onClick={() => {
                if (editing) {
                  setDraft('');
                  localStorage.removeItem(draftKey);
                }
                setEditing(null);
                setReply(null);
              }}
              className="grid h-6 w-6 place-items-center rounded-md text-mist hover:bg-[var(--bg-hover)] hover:text-foreground"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {draftAttachments.length > 0 && (
          <div className="mx-auto mb-2.5 flex max-w-4xl flex-wrap gap-2">
            {draftAttachments.map((file) => (
              <div
                key={file.localId}
                className={`animate-pop relative flex max-w-[240px] items-center gap-2.5 overflow-hidden rounded-xl border p-2 pr-8 text-xs ${
                  file.status === 'error'
                    ? 'border-flare/40 bg-flare-soft'
                    : 'border-line bg-panel'
                }`}
              >
                {file.previewUrl ? (
                  <img
                    src={file.previewUrl}
                    alt={file.fileName}
                    className="h-11 w-11 shrink-0 rounded-lg border border-line object-cover"
                  />
                ) : (
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-signal-soft text-signal">
                    <FileText size={18} />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-foreground">{file.fileName}</p>
                  <p className="text-[11px] text-mist">
                    {fileTypeLabel(file.mimeType)} · {formatFileSize(file.fileSize)}
                    {file.status === 'uploading' && ` · ${file.progress}%`}
                  </p>
                  {file.status === 'uploading' && (
                    <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                      <div
                        className="h-full rounded-full bg-signal transition-all duration-150"
                        style={{ width: `${Math.max(8, file.progress)}%` }}
                      />
                    </div>
                  )}
                  {file.status === 'error' && (
                    <button
                      type="button"
                      onClick={() => retryDraftAttachment(file.localId)}
                      className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-flare hover:underline"
                    >
                      <RotateCcw size={10} /> Retry
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  aria-label={`Remove ${file.fileName}`}
                  onClick={() => removeDraftAttachment(file.localId)}
                  className="absolute right-1.5 top-1.5 grid h-5 w-5 place-items-center rounded-full bg-[var(--bg-elevated)] text-mist transition hover:bg-flare-soft hover:text-flare"
                >
                  <X size={11} />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="relative mx-auto flex max-w-4xl items-end gap-1.5 rounded-2xl border border-line bg-panel p-2 shadow-composer transition focus-within:border-[var(--border-accent)] focus-within:ring-4 focus-within:ring-signal-soft">
          <input
            ref={fileRef}
            type="file"
            multiple
            accept={ACCEPT_ATTRIBUTE}
            className="hidden"
            onChange={(event) => {
              if (event.target.files) queueFiles(event.target.files);
            }}
          />
          <button
            type="button"
            disabled={!capabilities.data?.attachmentsEnabled || uploading || Boolean(editing)}
            onClick={() => fileRef.current?.click()}
            title={
              capabilities.data?.attachmentsEnabled
                ? 'Attach images or documents'
                : 'Attachments require object storage configuration'
            }
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-mist transition hover:bg-[var(--bg-hover)] hover:text-foreground disabled:opacity-35"
          >
            {uploading ? (
              <LoaderCircle size={19} className="animate-spin text-signal" />
            ) : (
              <Paperclip size={19} />
            )}
            <span className="sr-only">Attach a file</span>
          </button>

          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setEmojiOpen((open) => !open)}
              title="Insert emoji"
              aria-label="Open emoji picker"
              aria-expanded={emojiOpen}
              className={`grid h-10 w-10 place-items-center rounded-xl transition ${
                emojiOpen
                  ? 'bg-signal-soft text-signal'
                  : 'text-mist hover:bg-[var(--bg-hover)] hover:text-foreground'
              }`}
            >
              <Smile size={19} />
            </button>
            {emojiOpen && (
              <EmojiPicker
                align="left"
                onSelect={insertEmoji}
                onClose={() => setEmojiOpen(false)}
              />
            )}
          </div>

          <label className="sr-only" htmlFor="message-composer">
            Message
          </label>
          <textarea
            ref={composerRef}
            id="message-composer"
            rows={1}
            value={draft}
            onPaste={handlePaste}
            onChange={(event) => draftChanged(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }}
            placeholder={
              editing ? 'Edit your message…' : `Message ${conversationName(item, user.id)}`
            }
            className="max-h-36 min-h-10 flex-1 resize-none bg-transparent px-1.5 py-2 text-[15px] leading-6 text-foreground outline-none placeholder:text-faint"
          />

          <button
            type="submit"
            disabled={(!draft.trim() && !readyUploads.length) || uploading}
            title={editing ? 'Save edit' : 'Send message'}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-signal text-signal-ink shadow-sm transition hover:bg-signal-hover disabled:bg-[var(--bg-elevated)] disabled:text-faint disabled:shadow-none"
          >
            {editing ? <Check size={18} strokeWidth={2.5} /> : <Send size={17} />}
            <span className="sr-only">{editing ? 'Save edit' : 'Send message'}</span>
          </button>
        </div>
      </form>

      {details && <ConversationDetails conversation={item} onClose={() => setDetails(false)} />}
      {forwarding && (
        <ForwardMessageModal message={forwarding} onClose={() => setForwarding(null)} />
      )}
    </section>
  );
}

function DateSeparator({ value }: { value: string }) {
  return (
    <div className="my-5 flex items-center gap-3">
      <span className="h-px flex-1 bg-line" />
      <span className="font-mono text-[10px] font-medium uppercase tracking-[.16em] text-faint">
        {dateLabel(value)}
      </span>
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}

function Status({ message, pending }: { message: Message; pending: PendingMessage | null }) {
  if (pending?.failed) return <span className="font-sans font-semibold text-flare">Failed</span>;
  if (pending) return <span className="font-sans">Sending</span>;
  if (message.receipts.length && message.receipts.every((receipt) => receipt.readAt))
    return (
      <>
        <CheckCheck size={13} className="text-signal" />
        <span className="sr-only">Read</span>
      </>
    );
  if (message.receipts.length && message.receipts.every((receipt) => receipt.deliveredAt))
    return (
      <>
        <CheckCheck size={13} />
        <span className="sr-only">Delivered</span>
      </>
    );
  return (
    <>
      <Check size={13} />
      <span className="sr-only">Sent</span>
    </>
  );
}
