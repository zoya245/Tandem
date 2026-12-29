import { useEffect, useState } from 'react';
import {
  Archive,
  Bell,
  BellOff,
  FileText,
  Image as ImageIcon,
  Pin,
  PinOff,
  Plus,
  Search,
  Users,
  X,
} from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { NavLink, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '../contexts/AuthContext';
import { usePresence } from '../contexts/SocketContext';
import { api } from '../lib/api';
import { conversationName, messageTime } from '../lib/format';
import type { Conversation, Message } from '../types';
import { Avatar } from './Avatar';
import { NewConversation } from './NewConversation';

type FilterTab = 'all' | 'unread' | 'direct' | 'groups' | 'archived';

export function ConversationList({ mobileHidden }: { mobileHidden: boolean }) {
  const { user } = useAuth();
  const { connected, onlineUsers } = usePresence();
  const [filter, setFilter] = useState('');
  const [tab, setTab] = useState<FilterTab>('all');
  const [creating, setCreating] = useState(false);
  const [messageSearchOpen, setMessageSearchOpen] = useState(false);
  const [messageQuery, setMessageQuery] = useState('');
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const conversations = useQuery({
    queryKey: ['conversations'],
    queryFn: () => api<{ conversations: Conversation[] }>('/api/conversations'),
    refetchOnWindowFocus: true,
    refetchInterval: connected ? false : 10_000,
  });
  const messageResults = useQuery({
    queryKey: ['message-search-global', messageQuery.trim()],
    queryFn: () =>
      api<{ messages: Message[] }>(`/api/messages/search?q=${encodeURIComponent(messageQuery.trim())}`),
    enabled: messageSearchOpen && messageQuery.trim().length > 0,
  });
  const preferences = useMutation({
    mutationFn: ({ id, prefs }: { id: string; prefs: Record<string, boolean> }) =>
      api<{ conversation: Conversation }>(`/api/conversations/${id}/preferences`, {
        method: 'PATCH',
        body: JSON.stringify(prefs),
      }),
    onSuccess: ({ conversation }, { prefs }) => {
      queryClient.setQueryData<{ conversations: Conversation[] }>(['conversations'], (current) =>
        current
          ? {
              conversations: current.conversations.map((item) =>
                item.id === conversation.id
                  ? { ...item, isPinned: conversation.isPinned, isMuted: conversation.isMuted, isArchived: conversation.isArchived }
                  : item,
              ),
            }
          : current,
      );
      void queryClient.invalidateQueries({ queryKey: ['conversations'] });
      if (prefs.archived) toast.success('Conversation archived');
    },
    onError: (error: Error) => toast.error(error.message),
  });

  useEffect(() => {
    const onNewShortcut = () => setCreating(true);
    window.addEventListener('relay:new-conversation', onNewShortcut);
    return () => window.removeEventListener('relay:new-conversation', onNewShortcut);
  }, []);

  if (!user) return null;

  const allConversations = conversations.data?.conversations ?? [];
  const archivedCount = allConversations.filter((item) => item.isArchived).length;
  const activeConversations = allConversations.filter((item) => !item.isArchived);
  const totalUnread = activeConversations.reduce((sum, item) => sum + item.unreadCount, 0);

  const visible = (tab === 'archived' ? allConversations : activeConversations).filter((item) => {
    if (tab === 'archived' && !item.isArchived) return false;
    const matchesSearch = conversationName(item, user.id)
      .toLowerCase()
      .includes(filter.toLowerCase());
    if (!matchesSearch) return false;
    if (tab === 'unread') return item.unreadCount > 0;
    if (tab === 'direct') return item.type === 'DIRECT';
    if (tab === 'groups') return item.type === 'GROUP';
    return true;
  });

  const tabs: Array<{ id: FilterTab; label: string; count?: number }> = [
    { id: 'all', label: 'All' },
    { id: 'unread', label: 'Unread', count: totalUnread > 0 ? totalUnread : undefined },
    { id: 'direct', label: 'Direct' },
    { id: 'groups', label: 'Groups' },
    { id: 'archived', label: 'Archived', count: archivedCount > 0 ? archivedCount : undefined },
  ];

  return (
    <>
      <section
        className={`${mobileHidden ? 'hidden' : 'flex'} w-full shrink-0 flex-col border-r border-line bg-surface transition-colors md:flex md:w-[328px] xl:w-[368px]`}
      >
        <header className="border-b border-line px-4 pb-3 pt-5 sm:px-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <p className="font-mono text-[10px] uppercase tracking-[.22em] text-signal">
                  Live inbox
                </p>
                <span
                  title={connected ? 'Real-time connected' : 'Reconnecting'}
                  className={`h-1.5 w-1.5 rounded-full ${
                    connected ? 'bg-[var(--success)]' : 'bg-flare animate-pulse'
                  }`}
                />
              </div>
              <h1 className="mt-0.5 font-display text-2xl font-bold tracking-tight text-foreground">
                Messages
              </h1>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setMessageSearchOpen((open) => !open);
                  if (messageSearchOpen) setMessageQuery('');
                }}
                title="Search all messages"
                aria-label="Search all messages"
                aria-expanded={messageSearchOpen}
                className={`grid h-10 w-10 place-items-center rounded-xl border transition ${
                  messageSearchOpen
                    ? 'border-[var(--border-accent)] bg-signal-soft text-signal'
                    : 'border-line bg-panel text-mist hover:text-foreground'
                }`}
              >
                <Search size={18} />
              </button>
              <button
                type="button"
                onClick={() => setCreating(true)}
                title="New conversation"
                className="grid h-10 w-10 place-items-center rounded-xl bg-signal text-signal-ink shadow-sm transition hover:bg-signal-hover"
              >
                <Plus size={20} strokeWidth={2.5} />
                <span className="sr-only">New conversation</span>
              </button>
            </div>
          </div>

          <label className="relative mt-4 block">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mist"
              size={15}
            />
            <span className="sr-only">Filter conversations</span>
            <input
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              placeholder="Filter conversations"
              className="h-9 w-full rounded-xl border border-line bg-[var(--bg-input)] pl-9 pr-8 text-sm text-foreground outline-none transition placeholder:text-faint focus:border-signal/60 focus:ring-4 focus:ring-signal-soft"
            />
            {filter && (
              <button
                type="button"
                aria-label="Clear filter"
                onClick={() => setFilter('')}
                className="absolute right-2 top-1/2 grid h-5 w-5 -translate-y-1/2 place-items-center rounded-md text-mist hover:bg-[var(--bg-hover)] hover:text-foreground"
              >
                <X size={12} />
              </button>
            )}
          </label>

          <div
            className="mt-3 flex items-center gap-1"
            role="tablist"
            aria-label="Conversation filters"
          >
            {tabs.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                    active
                      ? 'bg-signal-soft text-signal'
                      : 'text-mist hover:bg-[var(--bg-hover)] hover:text-foreground'
                  }`}
                >
                  {item.label}
                  {item.count !== undefined && (
                    <span className="rounded-md bg-signal px-1.5 py-0.2 font-mono text-[10px] font-bold text-signal-ink">
                      {item.count > 99 ? '99+' : item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {messageSearchOpen && (
            <div className="mt-3 rounded-xl border border-line bg-[var(--bg-input)] p-2.5">
              <label className="relative block">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mist"
                  size={14}
                />
                <span className="sr-only">Search messages across Tandem</span>
                <input
                  autoFocus
                  value={messageQuery}
                  onChange={(event) => setMessageQuery(event.target.value)}
                  placeholder="Search messages across Tandem"
                  className="h-8 w-full rounded-lg bg-transparent pl-8 pr-7 text-xs text-foreground outline-none placeholder:text-faint"
                />
                {messageQuery && (
                  <button
                    type="button"
                    aria-label="Clear message search"
                    onClick={() => setMessageQuery('')}
                    className="absolute right-1 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded text-mist hover:text-foreground"
                  >
                    <X size={12} />
                  </button>
                )}
              </label>
              {messageQuery.trim().length > 0 && (
                <div className="mt-2 max-h-52 space-y-1 overflow-y-auto">
                  {(messageResults.data?.messages ?? []).map((found) => (
                    <button
                      key={found.id}
                      type="button"
                      onClick={() =>
                        navigate(`/messages/${found.conversationId}?message=${found.id}`)
                      }
                      className="w-full rounded-lg px-2.5 py-2 text-left transition hover:bg-[var(--bg-hover)]"
                    >
                      <span className="flex items-center justify-between gap-2">
                        <strong className="truncate text-xs font-semibold text-foreground">
                          {found.conversation
                            ? conversationName(found.conversation, user.id)
                            : 'Conversation'}
                        </strong>
                        <time className="shrink-0 font-mono text-[10px] text-faint">
                          {messageTime(found.createdAt)}
                        </time>
                      </span>
                      <span className="mt-0.5 block truncate text-xs text-mist">
                        {found.content}
                      </span>
                    </button>
                  ))}
                  {!messageResults.isLoading &&
                    (messageResults.data?.messages ?? []).length === 0 && (
                      <p className="py-3 text-center text-xs text-mist">No matching messages.</p>
                    )}
                </div>
              )}
            </div>
          )}
        </header>

        <div className="flex-1 overflow-y-auto p-2.5">
          {conversations.isLoading &&
            [...Array(6)].map((_, index) => (
              <div
                key={index}
                className="mb-1.5 flex items-center gap-3 rounded-xl p-3"
              >
                <div className="h-10 w-10 shrink-0 animate-pulse rounded-xl bg-[var(--bg-elevated)]" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-2/3 animate-pulse rounded bg-[var(--bg-elevated)]" />
                  <div className="h-3 w-4/5 animate-pulse rounded bg-[var(--bg-elevated)]" />
                </div>
              </div>
            ))}
          {conversations.isError && (
            <div className="m-2 rounded-xl border border-flare/30 bg-flare-soft p-4 text-sm text-[var(--danger-text)]">
              <p className="font-medium">Conversations unavailable</p>
              <p className="mt-1 text-xs opacity-90">Check your connection. Retrying shortly.</p>
              <button
                type="button"
                onClick={() => void conversations.refetch()}
                className="mt-2.5 text-xs font-semibold underline"
              >
                Retry now
              </button>
            </div>
          )}
          {!conversations.isLoading && visible.length === 0 && (
            <div className="grid place-items-center px-6 py-16 text-center">
              <span className="grid h-12 w-12 place-items-center rounded-2xl border border-line bg-[var(--bg-input)] text-faint">
                <Archive size={22} />
              </span>
              <p className="mt-3 text-sm font-semibold text-foreground">No conversations here</p>
              <p className="mt-1 text-xs text-mist">
                {filter || tab !== 'all'
                  ? 'Try adjusting your search or filter.'
                  : 'Start a new conversation with the + button.'}
              </p>
            </div>
          )}
          {visible.map((conversation) => {
            const other =
              conversation.members.find((member) => member.userId !== user.id)?.user ?? user;
            const isGroup = conversation.type === 'GROUP';
            const online = !isGroup && other.id !== user.id && onlineUsers.has(other.id);
            const last = conversation.messages[0];
            const preview = !last
              ? 'No messages yet'
              : last.deletedAt
                ? 'Message removed'
                : last.type === 'IMAGE'
                  ? last.content || 'Sent an image'
                  : last.type === 'FILE'
                    ? last.content || 'Sent an attachment'
                    : last.content;
            const senderPrefix =
              last && !last.deletedAt && last.type !== 'SYSTEM'
                ? last.senderId === user.id
                  ? 'You: '
                  : isGroup && last.sender
                    ? `${last.sender.displayName.split(' ')[0]}: `
                    : ''
                : '';

            return (
              <div key={conversation.id} className="group/list relative mb-1">
                <NavLink
                  to={`/messages/${conversation.id}`}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-xl border p-2.5 transition ${
                      isActive
                        ? 'border-[var(--border-accent)] bg-signal-soft shadow-sm'
                        : 'border-transparent hover:bg-[var(--bg-hover)]'
                    }`
                  }
                >
                  {isGroup ? (
                    <span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-line bg-[var(--bg-elevated)] text-signal">
                      <Users size={18} />
                    </span>
                  ) : (
                    <Avatar user={other} online={online} />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <strong className="flex min-w-0 items-center gap-1 truncate text-sm font-semibold text-foreground">
                        <span className="truncate">
                          {conversationName(conversation, user.id)}
                        </span>
                        {conversation.isPinned && (
                          <Pin size={11} className="shrink-0 text-signal" aria-label="Pinned" />
                        )}
                        {conversation.isMuted && (
                          <BellOff size={11} className="shrink-0 text-faint" aria-label="Muted" />
                        )}
                      </strong>
                      {last && (
                        <time
                          className={`shrink-0 font-mono text-[10px] ${
                            conversation.unreadCount > 0 ? 'font-semibold text-signal' : 'text-faint'
                          }`}
                        >
                          {messageTime(last.createdAt)}
                        </time>
                      )}
                    </span>
                    <span className="mt-0.5 flex items-center justify-between gap-2">
                      <span
                        className={`flex min-w-0 items-center gap-1 truncate text-xs ${
                          conversation.unreadCount > 0
                            ? 'font-medium text-secondary'
                            : 'text-mist'
                        }`}
                      >
                        {last && !last.deletedAt && last.type === 'IMAGE' && (
                          <ImageIcon size={12} className="shrink-0 text-signal" />
                        )}
                        {last && !last.deletedAt && last.type === 'FILE' && (
                          <FileText size={12} className="shrink-0 text-signal" />
                        )}
                        <span className="truncate">
                          {senderPrefix}
                          {preview}
                        </span>
                      </span>
                      {conversation.unreadCount > 0 && (
                        <span className="grid min-w-5 shrink-0 place-items-center rounded-full bg-signal px-1.5 py-0.5 font-mono text-[10px] font-bold text-signal-ink">
                          {conversation.unreadCount}
                        </span>
                      )}
                    </span>
                  </span>
                </NavLink>
                <div className="absolute right-2 top-9 hidden items-center gap-0.5 rounded-lg border border-line bg-panel/95 p-0.5 shadow-sm group-hover/list:flex group-focus-within/list:flex">
                  <button
                    type="button"
                    disabled={preferences.isPending}
                    title={conversation.isPinned ? 'Unpin conversation' : 'Pin conversation'}
                    aria-label={conversation.isPinned ? 'Unpin conversation' : 'Pin conversation'}
                    onClick={() =>
                      preferences.mutate({
                        id: conversation.id,
                        prefs: { pinned: !conversation.isPinned },
                      })
                    }
                    className={`grid h-6 w-6 place-items-center rounded-md transition hover:bg-[var(--bg-hover)] ${
                      conversation.isPinned ? 'text-signal' : 'text-mist hover:text-foreground'
                    }`}
                  >
                    {conversation.isPinned ? <PinOff size={12} /> : <Pin size={12} />}
                  </button>
                  <button
                    type="button"
                    disabled={preferences.isPending}
                    title={conversation.isMuted ? 'Unmute conversation' : 'Mute conversation'}
                    aria-label={conversation.isMuted ? 'Unmute conversation' : 'Mute conversation'}
                    onClick={() =>
                      preferences.mutate({
                        id: conversation.id,
                        prefs: { muted: !conversation.isMuted },
                      })
                    }
                    className={`grid h-6 w-6 place-items-center rounded-md transition hover:bg-[var(--bg-hover)] ${
                      conversation.isMuted ? 'text-signal' : 'text-mist hover:text-foreground'
                    }`}
                  >
                    {conversation.isMuted ? <Bell size={12} /> : <BellOff size={12} />}
                  </button>
                  <button
                    type="button"
                    disabled={preferences.isPending}
                    title={conversation.isArchived ? 'Unarchive conversation' : 'Archive conversation'}
                    aria-label={
                      conversation.isArchived ? 'Unarchive conversation' : 'Archive conversation'
                    }
                    onClick={() =>
                      preferences.mutate({
                        id: conversation.id,
                        prefs: { archived: !conversation.isArchived },
                      })
                    }
                    className="grid h-6 w-6 place-items-center rounded-md text-mist transition hover:bg-[var(--bg-hover)] hover:text-foreground"
                  >
                    <Archive size={12} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
      <NewConversation open={creating} onClose={() => setCreating(false)} />
    </>
  );
}
