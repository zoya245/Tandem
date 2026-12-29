import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bookmark, MessageSquareText, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { AppNav } from '../components/AppNav';
import { Avatar } from '../components/Avatar';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../lib/api';
import { conversationName, dateLabel, messageTime } from '../lib/format';
import type { Message } from '../types';

export function SavedMessagesPage() {
  const { user } = useAuth();
  const client = useQueryClient();
  const bookmarks = useQuery({
    queryKey: ['bookmarks'],
    queryFn: () => api<{ messages: Message[] }>('/api/messages/bookmarks'),
  });
  const remove = useMutation({
    mutationFn: (messageId: string) =>
      api<{ messageId: string; bookmarked: boolean }>(`/api/messages/${messageId}/bookmark`, {
        method: 'DELETE',
      }),
    onSuccess: ({ messageId }) => {
      client.setQueryData<{ messageIds: string[] }>(['bookmark-ids'], (current) => ({
        messageIds: (current?.messageIds ?? []).filter((id) => id !== messageId),
      }));
      void client.invalidateQueries({ queryKey: ['bookmarks'] });
      toast.success('Removed from saved');
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const messages = bookmarks.data?.messages ?? [];

  return (
    <main className="flex min-h-screen bg-ink text-foreground transition-colors">
      <AppNav />
      <section className="w-full pt-16 lg:pt-0">
        <div className="mx-auto max-w-3xl px-6 py-10 sm:py-14">
          <p className="font-mono text-[11px] uppercase tracking-[.22em] text-signal">Bookmarks</p>
          <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight">Saved messages</h1>
          <p className="mt-1.5 text-sm text-mist">
            Important notes, links, and replies kept in one place.
          </p>

          <div className="mt-8 space-y-3">
            {bookmarks.isLoading && (
              <p className="rounded-2xl border border-line bg-panel p-8 text-center text-sm text-mist">
                Loading saved messages…
              </p>
            )}
            {bookmarks.isError && (
              <p role="alert" className="rounded-2xl border border-flare/30 bg-flare-soft p-6 text-sm text-[var(--danger-text)]">
                Could not load saved messages.{' '}
                <button type="button" className="font-semibold underline" onClick={() => void bookmarks.refetch()}>
                  Retry
                </button>
              </p>
            )}
            {!bookmarks.isLoading && !bookmarks.isError && messages.length === 0 && (
              <div className="grid place-items-center rounded-2xl border border-line bg-panel px-6 py-16 text-center">
                <span className="grid h-12 w-12 place-items-center rounded-2xl border border-line bg-[var(--bg-input)] text-signal">
                  <Bookmark size={22} />
                </span>
                <p className="mt-3 text-sm font-semibold text-foreground">Nothing saved yet</p>
                <p className="mt-1 text-xs text-mist">
                  Hover over any message and choose Save message to bookmark it.
                </p>
              </div>
            )}
            {messages.map((message) => (
              <article
                key={message.id}
                className="rounded-2xl border border-line bg-panel p-5 shadow-signal"
              >
                <div className="flex items-start gap-3">
                  {message.sender && <Avatar user={message.sender} size="sm" />}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs">
                      <strong className="font-semibold text-foreground">
                        {message.sender?.displayName ?? 'Former member'}
                      </strong>
                      {message.conversation && user && (
                        <Link
                          to={`/messages/${message.conversation.id}?message=${message.id}`}
                          className="inline-flex items-center gap-1 text-mist transition hover:text-signal"
                        >
                          <MessageSquareText size={12} />
                          {conversationName(message.conversation, user.id)}
                        </Link>
                      )}
                      <time className="font-mono text-[10px] text-faint">
                        {dateLabel(message.createdAt)} · {messageTime(message.createdAt)}
                      </time>
                    </div>
                    <p className="mt-2 break-words whitespace-pre-wrap text-sm leading-6 text-foreground">
                      {message.content}
                    </p>
                    {message.attachments.length > 0 && (
                      <p className="mt-1.5 text-xs text-mist">
                        {message.attachments.length} attachment(s)
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    aria-label="Remove bookmark"
                    title="Remove bookmark"
                    disabled={remove.isPending}
                    onClick={() => remove.mutate(message.id)}
                    className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-mist transition hover:bg-flare-soft hover:text-flare disabled:opacity-40"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
