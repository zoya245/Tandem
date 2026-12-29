import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, LoaderCircle, Search, Send, X } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../lib/api';
import { conversationName } from '../lib/format';
import type { Conversation, Message } from '../types';
import { Avatar } from './Avatar';

export function ForwardMessageModal({
  message,
  onClose,
}: {
  message: Message;
  onClose: () => void;
}) {
  const { user } = useAuth();
  const client = useQueryClient();
  const [filter, setFilter] = useState('');
  const [target, setTarget] = useState<string | null>(null);
  const conversations = useQuery({
    queryKey: ['conversations'],
    queryFn: () => api<{ conversations: Conversation[] }>('/api/conversations'),
  });
  const forward = useMutation({
    mutationFn: (conversationId: string) => {
      const attribution = `Forwarded from ${message.sender?.displayName ?? 'Tandem'}: ${message.content}`;
      const content = attribution.slice(0, 10_000);
      return api(`/api/conversations/${conversationId}/messages`, {
        method: 'POST',
        body: JSON.stringify({
          clientMessageId: crypto.randomUUID(),
          content,
          type: 'TEXT',
          replyToMessageId: null,
          attachments: [],
        }),
      });
    },
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['conversations'] });
      toast.success('Message forwarded');
      onClose();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const options = (conversations.data?.conversations ?? [])
    .filter((item) => !item.isArchived)
    .filter((item) =>
      conversationName(item, user?.id ?? '').toLowerCase().includes(filter.toLowerCase()),
    );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="forward-title"
      onKeyDown={(event) => {
        if (event.key === 'Escape') onClose();
      }}
      className="fixed inset-0 z-50 grid place-items-center bg-[var(--bg-backdrop)] p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.currentTarget === event.target) onClose();
      }}
    >
      <section className="animate-pop w-full max-w-md overflow-hidden rounded-2xl border border-line bg-panel shadow-popover">
        <header className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 id="forward-title" className="font-display text-base font-bold text-foreground">
            Forward message
          </h2>
          <button
            type="button"
            aria-label="Close forward dialog"
            onClick={onClose}
            className="grid h-8 w-8 place-items-center rounded-lg text-mist transition hover:bg-[var(--bg-hover)] hover:text-foreground"
          >
            <X size={17} />
          </button>
        </header>
        <div className="px-5 py-4">
          <p className="rounded-xl border border-line bg-[var(--bg-input)] px-3.5 py-2.5 text-xs leading-5 text-mist">
            <span className="font-semibold text-secondary">
              {message.sender?.displayName ?? 'Former member'}:{' '}
            </span>
            {message.content.slice(0, 180)}
          </p>
          {message.attachments.length > 0 && (
            <p className="mt-2 text-[11px] text-faint">
              Attachments are not copied when forwarding.
            </p>
          )}
          <label className="relative mt-4 block">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mist"
              size={15}
            />
            <span className="sr-only">Find a conversation</span>
            <input
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              placeholder="Find a conversation"
              className="h-10 w-full rounded-xl border border-line bg-[var(--bg-input)] pl-9 pr-3 text-sm text-foreground outline-none placeholder:text-faint focus:border-signal/60"
            />
          </label>
          <div className="mt-3 max-h-60 space-y-1 overflow-y-auto">
            {options.map((item) => {
              const other =
                item.type === 'DIRECT'
                  ? item.members.find((member) => member.userId !== user?.id)?.user
                  : undefined;
              const active = target === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTarget(item.id)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm transition ${
                    active ? 'bg-signal-soft' : 'hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  {other ? (
                    <Avatar user={other} size="sm" />
                  ) : (
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-signal-soft text-signal">
                      <Send size={14} />
                    </span>
                  )}
                  <span className="min-w-0 flex-1 truncate font-medium text-foreground">
                    {conversationName(item, user?.id ?? '')}
                  </span>
                  {active && <Check size={16} className="text-signal" />}
                </button>
              );
            })}
            {!conversations.isLoading && options.length === 0 && (
              <p className="py-6 text-center text-xs text-mist">No conversations found.</p>
            )}
          </div>
        </div>
        <footer className="flex justify-end gap-2 border-t border-line bg-surface/60 px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-xl px-4 text-xs font-medium text-mist transition hover:bg-[var(--bg-hover)] hover:text-foreground"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!target || forward.isPending}
            onClick={() => target && forward.mutate(target)}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-signal px-4 text-xs font-semibold text-signal-ink transition hover:bg-signal-hover disabled:opacity-40"
          >
            {forward.isPending ? (
              <LoaderCircle size={14} className="animate-spin" />
            ) : (
              <Send size={14} />
            )}
            Forward
          </button>
        </footer>
      </section>
    </div>
  );
}
