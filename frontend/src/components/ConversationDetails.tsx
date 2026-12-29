import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Archive,
  Bell,
  BellOff,
  Crown,
  Download,
  FileArchive,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  LogOut,
  Pin,
  PinOff,
  Search,
  Shield,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '../contexts/AuthContext';
import { usePresence } from '../contexts/SocketContext';
import { api } from '../lib/api';
import { fileTypeLabel, isImageMimeType } from '../lib/attachments';
import { conversationName, formatFileSize, relativeTime } from '../lib/format';
import type { Attachment, Conversation, User } from '../types';
import { Avatar } from './Avatar';

export function ConversationDetails({
  conversation,
  onClose,
}: {
  conversation: Conversation;
  onClose: () => void;
}) {
  const { user } = useAuth();
  const { onlineUsers } = usePresence();
  const navigate = useNavigate();
  const client = useQueryClient();
  const [name, setName] = useState(conversation.name ?? '');
  const [search, setSearch] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [panelTab, setPanelTab] = useState<'members' | 'files'>('members');
  const role = conversation.members.find((member) => member.userId === user?.id)?.role;
  const manager = role === 'OWNER' || role === 'ADMIN';

  const users = useQuery({
    queryKey: ['user-search', search],
    queryFn: () => api<{ users: User[] }>(`/api/users/search?q=${encodeURIComponent(search)}`),
    enabled: search.trim().length >= 2 && manager,
    staleTime: 30_000,
  });

  const sharedFiles = useQuery({
    queryKey: ['conversation-attachments', conversation.id],
    queryFn: () =>
      api<{ attachments: Array<Attachment & { messageId: string }> }>(
        `/api/conversations/${conversation.id}/attachments`,
      ),
    enabled: panelTab === 'files',
  });

  const change = useMutation({
    mutationFn: ({
      path,
      method,
      body,
    }: {
      path: string;
      method: string;
      body?: unknown;
      leave?: boolean;
    }) =>
      api(`/api/conversations/${conversation.id}${path}`, {
        method,
        ...(body ? { body: JSON.stringify(body) } : {}),
      }),
    onSuccess: (_result, input) => {
      void client.invalidateQueries({ queryKey: ['conversation', conversation.id] });
      void client.invalidateQueries({ queryKey: ['conversations'] });
      void client.invalidateQueries({ queryKey: ['messages', conversation.id] });
      if (input.leave) {
        onClose();
        navigate('/messages');
      }
    },
    onError: (error) => toast.error(error.message),
  });

  const preferences = useMutation({
    mutationFn: (prefs: { pinned?: boolean; muted?: boolean; archived?: boolean }) =>
      api<{ conversation: Conversation }>(`/api/conversations/${conversation.id}/preferences`, {
        method: 'PATCH',
        body: JSON.stringify(prefs),
      }),
    onSuccess: (result, prefs) => {
      void result;
      void client.invalidateQueries({ queryKey: ['conversation', conversation.id] });
      void client.invalidateQueries({ queryKey: ['conversations'] });
      if (prefs.archived) {
        toast.success('Conversation archived');
        onClose();
        navigate('/messages');
      } else toast.success('Preferences updated');
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const other =
    conversation.type === 'DIRECT'
      ? conversation.members.find((member) => member.userId !== user?.id)?.user
      : null;

  function openAttachment(attachmentId: string) {
    void api<{ downloadUrl: string }>(`/api/attachments/${attachmentId}/url`)
      .then(({ downloadUrl }) => {
        const link = document.createElement('a');
        link.href = downloadUrl;
        link.rel = 'noopener noreferrer';
        link.target = '_blank';
        link.click();
      })
      .catch((error: Error) => toast.error(error.message));
  }

  function renderFileIcon(mimeType: string) {
    if (isImageMimeType(mimeType)) return <ImageIcon size={16} className="text-signal" />;
    if (mimeType.includes('spreadsheet') || mimeType === 'text/csv')
      return <FileSpreadsheet size={16} className="text-signal" />;
    if (mimeType === 'application/zip') return <FileArchive size={16} className="text-signal" />;
    return <FileText size={16} className="text-signal" />;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="details-title"
      onKeyDown={(event) => {
        if (event.key === 'Escape') onClose();
      }}
      className="fixed inset-0 z-50 flex justify-end bg-[var(--bg-backdrop)] backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section className="animate-pop flex h-full w-full max-w-md flex-col border-l border-line bg-panel text-foreground shadow-popover">
        <header className="flex items-center justify-between border-b border-line px-6 py-4">
          <div className="min-w-0">
            <p className="font-mono text-[10px] uppercase tracking-[.22em] text-signal">
              {conversation.type === 'GROUP' ? 'Group info' : 'Conversation info'}
            </p>
            <h2 id="details-title" className="truncate font-display text-lg font-bold">
              {conversationName(conversation, user?.id ?? '')}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close conversation details"
            onClick={onClose}
            className="grid h-9 w-9 place-items-center rounded-xl text-mist transition hover:bg-[var(--bg-hover)] hover:text-foreground"
          >
            <X size={19} />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-6">
          <div className="flex flex-col items-center rounded-2xl border border-line bg-surface/70 p-5 text-center">
            {other ? (
              <Avatar user={other} size="xl" online={onlineUsers.has(other.id)} />
            ) : (
              <span className="grid h-16 w-16 place-items-center rounded-2xl border border-[var(--border-accent)] bg-signal-soft text-signal">
                <Users size={28} />
              </span>
            )}
            <p className="mt-3 font-display text-lg font-bold text-foreground">
              {conversationName(conversation, user?.id ?? '')}
            </p>
            <p className="mt-0.5 text-xs text-mist">
              {conversation.type === 'GROUP'
                ? `${conversation.members.length} members`
                : other
                  ? `@${other.username} · ${
                      onlineUsers.has(other.id)
                        ? 'Online now'
                        : `Last seen ${relativeTime(other.lastSeenAt)}`
                    }`
                  : 'Direct message'}
            </p>
            {other?.bio && (
              <p className="mt-2 max-w-xs text-xs leading-5 text-mist">{other.bio}</p>
            )}
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2">
            <button
              type="button"
              disabled={preferences.isPending}
              onClick={() => preferences.mutate({ pinned: !conversation.isPinned })}
              className={`flex flex-col items-center gap-1.5 rounded-xl border px-2 py-2.5 text-xs font-medium transition ${
                conversation.isPinned
                  ? 'border-[var(--border-accent)] bg-signal-soft text-signal'
                  : 'border-line bg-[var(--bg-input)] text-mist hover:text-foreground'
              }`}
            >
              {conversation.isPinned ? <PinOff size={16} /> : <Pin size={16} />}
              {conversation.isPinned ? 'Unpin' : 'Pin'}
            </button>
            <button
              type="button"
              disabled={preferences.isPending}
              onClick={() => preferences.mutate({ muted: !conversation.isMuted })}
              className={`flex flex-col items-center gap-1.5 rounded-xl border px-2 py-2.5 text-xs font-medium transition ${
                conversation.isMuted
                  ? 'border-[var(--border-accent)] bg-signal-soft text-signal'
                  : 'border-line bg-[var(--bg-input)] text-mist hover:text-foreground'
              }`}
            >
              {conversation.isMuted ? <Bell size={16} /> : <BellOff size={16} />}
              {conversation.isMuted ? 'Unmute' : 'Mute'}
            </button>
            <button
              type="button"
              disabled={preferences.isPending}
              onClick={() => preferences.mutate({ archived: !conversation.isArchived })}
              className="flex flex-col items-center gap-1.5 rounded-xl border border-line bg-[var(--bg-input)] px-2 py-2.5 text-xs font-medium text-mist transition hover:text-foreground"
            >
              <Archive size={16} />
              {conversation.isArchived ? 'Unarchive' : 'Archive'}
            </button>
          </div>

          {conversation.type === 'GROUP' && manager && (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                change.mutate({ path: '', method: 'PATCH', body: { name } });
              }}
              className="mt-5 flex items-end gap-2"
            >
              <label className="flex-1 text-xs font-medium text-secondary">
                Group name
                <input
                  value={name}
                  maxLength={100}
                  onChange={(event) => setName(event.target.value)}
                  className="mt-1.5 h-10 w-full rounded-xl border border-line bg-[var(--bg-input)] px-3.5 text-sm text-foreground outline-none focus:border-signal/60"
                />
              </label>
              <button
                type="submit"
                disabled={change.isPending || !name.trim()}
                className="h-10 rounded-xl bg-signal px-4 text-sm font-semibold text-signal-ink transition hover:bg-signal-hover disabled:opacity-40"
              >
                Save
              </button>
            </form>
          )}

          <div
            className="mt-6 grid grid-cols-2 rounded-xl border border-line bg-[var(--bg-input)] p-1 text-xs font-medium"
            role="tablist"
            aria-label="Details sections"
          >
            <button
              type="button"
              role="tab"
              aria-selected={panelTab === 'members'}
              onClick={() => setPanelTab('members')}
              className={`h-8 rounded-lg transition ${
                panelTab === 'members'
                  ? 'bg-panel text-foreground shadow-sm ring-1 ring-line'
                  : 'text-mist hover:text-foreground'
              }`}
            >
              Members ({conversation.members.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={panelTab === 'files'}
              onClick={() => setPanelTab('files')}
              className={`h-8 rounded-lg transition ${
                panelTab === 'files'
                  ? 'bg-panel text-foreground shadow-sm ring-1 ring-line'
                  : 'text-mist hover:text-foreground'
              }`}
            >
              Shared files
            </button>
          </div>

          {panelTab === 'members' ? (
            <>
              <div className="mt-4 space-y-2">
                {conversation.members.map((member) => {
                  const isOnline =
                    member.userId === user?.id || onlineUsers.has(member.userId);
                  return (
                    <div
                      key={member.userId}
                      className="flex items-center gap-3 rounded-xl border border-transparent px-2.5 py-2 transition hover:border-line hover:bg-[var(--bg-hover)]"
                    >
                      <Avatar user={member.user} size="sm" online={isOnline} />
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-foreground">
                          <span className="truncate">
                            {member.user.displayName}
                            {member.userId === user?.id ? ' (you)' : ''}
                          </span>
                          {member.role === 'OWNER' && (
                            <Crown size={12} className="shrink-0 text-signal" />
                          )}
                          {member.role === 'ADMIN' && (
                            <Shield size={12} className="shrink-0 text-signal" />
                          )}
                        </p>
                        <p className="text-xs text-mist">
                          @{member.user.username} · {member.role.toLowerCase()}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {role === 'OWNER' && member.userId !== user?.id && (
                          <button
                            type="button"
                            disabled={change.isPending}
                            onClick={() =>
                              change.mutate({
                                path: '/owner',
                                method: 'POST',
                                body: { userId: member.userId },
                              })
                            }
                            className="rounded-lg px-2 py-1 text-xs font-medium text-signal transition hover:bg-signal-soft"
                          >
                            Make owner
                          </button>
                        )}
                        {manager &&
                          member.userId !== user?.id &&
                          member.role !== 'OWNER' &&
                          (member.role !== 'ADMIN' || role === 'OWNER') && (
                            <button
                              type="button"
                              disabled={change.isPending}
                              onClick={() =>
                                change.mutate({
                                  path: `/members/${member.userId}`,
                                  method: 'DELETE',
                                })
                              }
                              className="rounded-lg px-2 py-1 text-xs font-medium text-flare transition hover:bg-flare-soft"
                            >
                              Remove
                            </button>
                          )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {conversation.type === 'GROUP' && manager && (
                <div className="mt-5 border-t border-line pt-5">
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-mist">
                    <UserPlus size={13} /> Add member
                  </p>
                  <label className="relative block">
                    <Search
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mist"
                      size={15}
                    />
                    <input
                      aria-label="Search members to add"
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder="Find someone to add"
                      className="h-10 w-full rounded-xl border border-line bg-[var(--bg-input)] pl-9 pr-3 text-sm text-foreground outline-none placeholder:text-faint focus:border-signal/60"
                    />
                  </label>
                  <div className="mt-2 space-y-1">
                    {users.data?.users
                      .filter(
                        (candidate) =>
                          !conversation.members.some((m) => m.userId === candidate.id),
                      )
                      .map((candidate) => (
                        <button
                          key={candidate.id}
                          type="button"
                          disabled={change.isPending}
                          onClick={() => {
                            change.mutate({
                              path: '/members',
                              method: 'POST',
                              body: { userId: candidate.id },
                            });
                            setSearch('');
                          }}
                          className="flex w-full items-center justify-between rounded-xl border border-line bg-[var(--bg-input)] px-3 py-2 text-sm transition hover:border-[var(--border-accent)] hover:bg-signal-soft"
                        >
                          <span className="truncate font-medium text-foreground">
                            {candidate.displayName}
                          </span>
                          <span className="text-xs font-semibold text-signal">Add</span>
                        </button>
                      ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="mt-4 space-y-2">
              {sharedFiles.isLoading && (
                <p className="py-6 text-center text-xs text-mist">Loading shared files…</p>
              )}
              {sharedFiles.isError && (
                <p className="py-6 text-center text-xs text-flare">
                  Could not load shared files.
                </p>
              )}
              {sharedFiles.data?.attachments.length === 0 && (
                <p className="py-8 text-center text-xs text-mist">
                  No files have been shared in this conversation yet.
                </p>
              )}
              {sharedFiles.data?.attachments.map((file) => (
                <button
                  key={file.id}
                  type="button"
                  onClick={() => openAttachment(file.id)}
                  className="flex w-full items-center gap-3 rounded-xl border border-line bg-[var(--bg-input)] px-3 py-2.5 text-left transition hover:border-[var(--border-accent)] hover:bg-signal-soft"
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-signal-soft">
                    {renderFileIcon(file.mimeType)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-foreground">
                      {file.fileName}
                    </span>
                    <span className="block text-[11px] text-mist">
                      {fileTypeLabel(file.mimeType)} · {formatFileSize(file.fileSize)}
                    </span>
                  </span>
                  <Download size={15} className="shrink-0 text-mist" />
                </button>
              ))}
            </div>
          )}
        </div>

        {(conversation.type === 'GROUP' || role === 'OWNER' || conversation.type === 'DIRECT') && (
          <footer className="space-y-2.5 border-t border-line bg-surface/60 px-6 py-4">
            {conversation.type === 'GROUP' && (
              <div>
                <button
                  type="button"
                  disabled={role === 'OWNER' || change.isPending}
                  onClick={() =>
                    change.mutate({
                      path: `/members/${user?.id}`,
                      method: 'DELETE',
                      leave: true,
                    })
                  }
                  className="inline-flex items-center gap-2 text-sm font-medium text-flare transition hover:opacity-85 disabled:text-faint"
                >
                  <LogOut size={15} />
                  Leave group
                </button>
                {role === 'OWNER' && (
                  <p className="mt-1 text-xs text-mist">
                    Make another member the owner before leaving, or delete this group.
                  </p>
                )}
              </div>
            )}
            {(conversation.type === 'DIRECT' || role === 'OWNER') && (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={change.isPending}
                  onClick={() => {
                    if (confirmDelete) change.mutate({ path: '', method: 'DELETE', leave: true });
                    else setConfirmDelete(true);
                  }}
                  className="inline-flex items-center gap-2 text-sm font-medium text-flare transition hover:opacity-85"
                >
                  <Trash2 size={15} />
                  {confirmDelete
                    ? 'Confirm delete for everyone'
                    : 'Delete conversation for everyone'}
                </button>
                {confirmDelete && (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="text-xs font-medium text-mist hover:text-foreground"
                  >
                    Cancel
                  </button>
                )}
              </div>
            )}
          </footer>
        )}
      </section>
    </div>
  );
}
