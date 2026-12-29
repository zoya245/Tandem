import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, LoaderCircle, Search, Users, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { api } from '../lib/api';
import type { Conversation, User } from '../types';
import { Avatar } from './Avatar';

export function NewConversation({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [mode, setMode] = useState<'DIRECT' | 'GROUP'>('DIRECT');
  const [query, setQuery] = useState('');
  const [name, setName] = useState('');
  const [selected, setSelected] = useState<User[]>([]);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const users = useQuery({
    queryKey: ['user-search', query],
    queryFn: () => api<{ users: User[] }>(`/api/users/search?q=${encodeURIComponent(query)}`),
    enabled: open && query.trim().length >= 2,
    staleTime: 30_000,
  });
  const directory = useQuery({
    queryKey: ['people'],
    queryFn: () => api<{ users: User[] }>('/api/users'),
    enabled: open && query.trim().length < 2,
    staleTime: 30_000,
  });
  const create = useMutation({
    mutationFn: () =>
      api<{ conversation: Conversation }>('/api/conversations', {
        method: 'POST',
        body: JSON.stringify(
          mode === 'DIRECT'
            ? { type: 'DIRECT', memberIds: [selected[0]!.id] }
            : { type: 'GROUP', name, memberIds: selected.map((user) => user.id) },
        ),
      }),
    onError: (error) => toast.error(error.message),
    onSuccess: ({ conversation }) => {
      void queryClient.invalidateQueries({ queryKey: ['conversations'] });
      navigate(`/messages/${conversation.id}`);
      close();
    },
  });
  if (!open) return null;

  function close() {
    setSelected([]);
    setName('');
    setQuery('');
    onClose();
  }
  function toggle(user: User) {
    if (mode === 'DIRECT') setSelected([user]);
    else
      setSelected((current) =>
        current.some((item) => item.id === user.id)
          ? current.filter((item) => item.id !== user.id)
          : [...current, user],
      );
  }

  const canCreate = selected.length > 0 && (mode === 'DIRECT' || name.trim().length > 0);
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-conversation-title"
      onKeyDown={(event) => {
        if (event.key === 'Escape') close();
      }}
      className="fixed inset-0 z-50 grid place-items-center bg-[var(--bg-backdrop)] p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.currentTarget === event.target) close();
      }}
    >
      <section className="animate-pop w-full max-w-lg overflow-hidden rounded-2xl border border-line bg-panel shadow-popover">
        <header className="flex items-center justify-between border-b border-line px-6 py-4">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[.22em] text-signal">
              Open a channel
            </p>
            <h2
              id="new-conversation-title"
              className="mt-0.5 font-display text-lg font-bold text-foreground"
            >
              New conversation
            </h2>
          </div>
          <button
            type="button"
            onClick={close}
            className="grid h-9 w-9 place-items-center rounded-xl text-mist transition hover:bg-[var(--bg-hover)] hover:text-foreground"
          >
            <X size={18} />
            <span className="sr-only">Close</span>
          </button>
        </header>

        <div className="p-6">
          <div className="grid grid-cols-2 rounded-xl border border-line bg-[var(--bg-input)] p-1 text-sm">
            {(['DIRECT', 'GROUP'] as const).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => {
                  setMode(value);
                  setSelected([]);
                }}
                className={`h-9 rounded-lg font-medium transition ${
                  mode === value
                    ? 'bg-panel text-foreground shadow-sm ring-1 ring-line'
                    : 'text-mist hover:text-foreground'
                }`}
              >
                {value === 'DIRECT' ? 'Direct message' : 'Group'}
              </button>
            ))}
          </div>

          {mode === 'GROUP' && (
            <label className="mt-5 block text-sm font-medium text-secondary">
              Group name
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={100}
                placeholder="Platform crew"
                className="mt-1.5 h-10 w-full rounded-xl border border-line bg-[var(--bg-input)] px-3.5 text-sm text-foreground outline-none transition placeholder:text-faint focus:border-signal/60 focus:ring-4 focus:ring-signal-soft"
              />
            </label>
          )}

          {selected.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {selected.map((user) => (
                <button
                  key={user.id}
                  type="button"
                  onClick={() => toggle(user)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-accent)] bg-signal-soft px-3 py-1 text-xs font-medium text-signal transition hover:opacity-85"
                >
                  {user.displayName}
                  <X size={12} />
                </button>
              ))}
            </div>
          )}

          <label className="relative mt-5 block">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-mist"
              size={16}
            />
            <input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by name or username"
              className="h-10 w-full rounded-xl border border-line bg-[var(--bg-input)] pl-10 pr-4 text-sm text-foreground outline-none transition placeholder:text-faint focus:border-signal/60 focus:ring-4 focus:ring-signal-soft"
            />
          </label>

          <div className="mt-3 max-h-56 space-y-1 overflow-y-auto">
            {users.isFetching && (
              <div className="flex items-center justify-center gap-2 p-5 text-sm text-mist">
                <LoaderCircle size={16} className="animate-spin" />
                Searching…
              </div>
            )}
            {query.trim().length < 2 && (
              <p className="px-3 pb-1 pt-2 font-mono text-[10px] uppercase tracking-[.18em] text-faint">
                People on Tandem
              </p>
            )}
            {query.trim().length < 2 &&
              directory.isLoading && (
                <div className="flex items-center justify-center gap-2 p-5 text-sm text-mist">
                  <LoaderCircle size={16} className="animate-spin" />
                  Loading people…
                </div>
              )}
            {!users.isFetching && query.trim().length >= 2 && (users.data?.users ?? []).length === 0 && (
              <p className="p-5 text-center text-sm text-mist">No people found.</p>
            )}
            {(query.trim().length >= 2 ? (users.data?.users ?? []) : (directory.data?.users ?? [])).map(
              (user) => {
                const active = selected.some((item) => item.id === user.id);
                return (
                  <button
                    key={user.id}
                    type="button"
                    onClick={() => toggle(user)}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                      active ? 'bg-signal-soft' : 'hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    <Avatar user={user} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-foreground">
                        {user.displayName}
                      </span>
                      <span className="block truncate text-xs text-mist">
                        @{user.username}
                        {user.bio ? ` · ${user.bio}` : ''}
                      </span>
                    </span>
                    {active && <Check className="text-signal" size={17} />}
                  </button>
                );
              },
            )}
          </div>
        </div>

        <footer className="flex items-center justify-between border-t border-line bg-surface/60 px-6 py-4">
          <span className="flex items-center gap-1.5 text-xs text-mist">
            <Users size={14} /> {selected.length} selected
          </span>
          <button
            type="button"
            disabled={!canCreate || create.isPending}
            onClick={() => create.mutate()}
            className="h-9 rounded-xl bg-signal px-5 text-sm font-semibold text-signal-ink transition hover:bg-signal-hover disabled:opacity-40"
          >
            {create.isPending ? 'Creating…' : 'Start conversation'}
          </button>
        </footer>
      </section>
    </div>
  );
}
