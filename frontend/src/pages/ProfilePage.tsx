import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, Camera, Check, Mail, ShieldCheck, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { AppNav } from '../components/AppNav';
import { Avatar } from '../components/Avatar';
import { useAuth } from '../contexts/AuthContext';
import { api, RequestError } from '../lib/api';
import { AVATAR_PRESETS, prepareAvatarFile } from '../lib/avatars';
import { validatePassword } from '../lib/validation';
import type { User } from '../types';

type Capabilities = {
  attachmentsEnabled: boolean;
  emailVerificationEnabled: boolean;
  emailVerificationRequired: boolean;
};

export function ProfilePage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [username, setUsername] = useState(user?.username ?? '');
  const [bio, setBio] = useState(user?.bio ?? '');
  const [avatarPreset, setAvatarPreset] = useState<string | null>(user?.avatarPreset ?? null);
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl ?? '');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [saved, setSaved] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');

  const capabilities = useQuery({
    queryKey: ['capabilities'],
    queryFn: () => api<Capabilities>('/api/config'),
  });

  useEffect(() => {
    if (!user) return;
    setDisplayName(user.displayName);
    setUsername(user.username);
    setBio(user.bio ?? '');
    setAvatarPreset(user.avatarPreset ?? null);
    setAvatarUrl(user.avatarUrl ?? '');
  }, [user]);

  const profile = useMutation({
    mutationFn: (input: {
      displayName: string;
      username: string;
      bio: string;
      avatarPreset: string | null;
      avatarUrl: string | null;
    }) => api<{ user: User }>('/api/users/me', { method: 'PATCH', body: JSON.stringify(input) }),
    onSuccess: ({ user: updated }) => {
      queryClient.setQueryData(['me'], { user: updated });
      setFieldErrors({});
      setSaved(true);
      toast.success('Profile updated');
    },
    onError: (error) => {
      if (error instanceof RequestError) setFieldErrors(error.fieldErrors ?? {});
      toast.error(error.message);
    },
  });

  const avatarUpload = useMutation({
    mutationFn: async (blob: Blob) =>
      api<{ user: User }>('/api/avatars/me', {
        method: 'PUT',
        body: blob,
        headers: { 'content-type': blob.type || 'image/jpeg' },
      }),
    onSuccess: ({ user: updated }) => {
      queryClient.setQueryData(['me'], { user: updated });
      setSaved(false);
      toast.success('Profile photo updated');
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const removePhoto = useMutation({
    mutationFn: () => api<{ user: User }>('/api/avatars/me', { method: 'DELETE' }),
    onSuccess: ({ user: updated }) => {
      queryClient.setQueryData(['me'], { user: updated });
      setAvatarPreset(null);
      setAvatarUrl('');
      setSaved(false);
      toast.success('Profile photo removed');
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const resend = useMutation({
    mutationFn: () => api<{ sent: boolean; alreadyVerified?: boolean }>('/api/auth/resend-verification', { method: 'POST' }),
    onSuccess: (result) =>
      toast.success(
        result.alreadyVerified
          ? 'Your email is already verified'
          : 'Verification email sent. Check your inbox.',
      ),
    onError: (error: Error) => toast.error(error.message),
  });

  const changePassword = useMutation({
    mutationFn: (input: { currentPassword: string; newPassword: string }) =>
      api<{ user: User; revokedOtherSessions: number }>('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    onSuccess: (result) => {
      queryClient.setQueryData(['me'], { user: result.user });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordError('');
      toast.success(
        result.revokedOtherSessions > 0
          ? `Password updated · signed out ${result.revokedOtherSessions} other session(s)`
          : 'Password updated',
      );
    },
    onError: (error) => {
      if (error instanceof RequestError) setPasswordError(error.fieldErrors?.newPassword?.[0] ?? error.message);
      else setPasswordError((error as Error).message);
    },
  });

  if (!user) return null;

  async function onAvatarFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const blob = await prepareAvatarFile(file);
      avatarUpload.mutate(blob);
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setUploading(false);
    }
  }

  function submitProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(false);
    profile.mutate({
      displayName: displayName.trim(),
      username: username.trim(),
      bio: bio.trim(),
      avatarPreset: avatarUrl.trim() ? null : avatarPreset,
      avatarUrl: avatarUrl.trim() || null,
    });
  }

  function submitPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordError('');
    const errors = validatePassword(newPassword);
    if (errors.length) {
      setPasswordError(errors[0]!);
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New passwords do not match');
      return;
    }
    changePassword.mutate({ currentPassword, newPassword });
  }

  const joinedDate = new Intl.DateTimeFormat(undefined, {
    month: 'long',
    year: 'numeric',
  }).format(new Date(user.createdAt));
  const verificationEnabled = capabilities.data?.emailVerificationEnabled ?? false;

  return (
    <main className="flex min-h-screen bg-ink text-foreground transition-colors">
      <AppNav />
      <section className="w-full pt-16 lg:pt-0">
        <div className="mx-auto max-w-3xl px-6 py-10 sm:py-14">
          <p className="font-mono text-[11px] uppercase tracking-[.22em] text-signal">Account</p>
          <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight">Your profile</h1>
          <p className="mt-1.5 text-sm text-mist">How people recognize you across Tandem.</p>

          <div className="mt-8 overflow-hidden rounded-2xl border border-line bg-panel shadow-signal">
            <div className="flex flex-col gap-6 border-b border-line bg-surface/60 p-6 sm:flex-row sm:items-center sm:p-8">
              <div className="relative inline-block self-start">
                <Avatar
                  user={{ displayName, avatarUrl: avatarUrl.trim() || null }}
                  avatarPreset={avatarPreset}
                  size="xl"
                  online
                />
                <label
                  title="Upload a profile photo"
                  className="absolute -bottom-1.5 -right-1.5 grid h-8 w-8 cursor-pointer place-items-center rounded-xl border-4 border-panel bg-signal text-signal-ink transition hover:bg-signal-hover"
                >
                  <Camera size={13} />
                  <span className="sr-only">Upload a profile photo</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    className="hidden"
                    disabled={uploading || avatarUpload.isPending}
                    onChange={(event) => {
                      void onAvatarFile(event);
                    }}
                  />
                </label>
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="truncate font-display text-xl font-bold text-foreground">
                  {displayName || user.displayName}
                </h2>
                <p className="text-sm text-signal">@{username || user.username}</p>
                {bio && <p className="mt-2 text-sm leading-6 text-mist">{bio}</p>}
                <div className="mt-3 flex flex-wrap gap-4 text-xs text-mist">
                  <span className="inline-flex items-center gap-1.5">
                    <Mail size={13} /> {user.email}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar size={13} /> Joined {joinedDate}
                  </span>
                </div>
              </div>
            </div>

            <form onSubmit={submitProfile} className="space-y-5 p-6 sm:p-8">
              <div className="grid gap-5 sm:grid-cols-2">
                <ProfileField
                  label="Display name"
                  value={displayName}
                  onChange={(event) => {
                    setSaved(false);
                    setDisplayName(event.target.value);
                  }}
                  error={fieldErrors.displayName?.[0]}
                />
                <ProfileField
                  label="Username"
                  value={username}
                  onChange={(event) => {
                    setSaved(false);
                    setUsername(event.target.value);
                  }}
                  error={fieldErrors.username?.[0]}
                />
              </div>
              <label className="block text-sm font-medium text-secondary">
                Bio
                <textarea
                  aria-label="Bio"
                  rows={2}
                  maxLength={160}
                  value={bio}
                  onChange={(event) => {
                    setSaved(false);
                    setBio(event.target.value);
                  }}
                  placeholder="A short note for your teammates"
                  className="mt-1.5 w-full resize-none rounded-xl border border-line bg-[var(--bg-input)] px-4 py-2.5 text-sm text-foreground outline-none transition placeholder:text-faint focus:border-signal/70 focus:ring-4 focus:ring-signal-soft"
                />
                <span className="mt-1 block text-right text-[11px] text-faint">{bio.length}/160</span>
              </label>

              <div>
                <p className="text-sm font-medium text-secondary">Avatar preset</p>
                <p className="mt-0.5 text-xs text-mist">
                  Pick a gradient that shows when you have no photo.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {AVATAR_PRESETS.map((preset) => {
                    const active = !avatarUrl.trim() && avatarPreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        aria-label={`${preset.label} preset`}
                        aria-pressed={active}
                        onClick={() => {
                          setAvatarPreset(preset.id);
                          setAvatarUrl('');
                          setSaved(false);
                        }}
                        style={{ background: preset.background, color: preset.color }}
                        className={`grid h-10 w-10 place-items-center rounded-xl font-display text-xs font-bold transition ${
                          active ? 'ring-2 ring-signal ring-offset-2 ring-offset-panel' : 'opacity-85 hover:opacity-100'
                        }`}
                      >
                        {active ? <Check size={16} /> : preset.label.slice(0, 2)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <ProfileField
                label="Avatar URL"
                type="url"
                required={false}
                value={avatarUrl}
                onChange={(event) => {
                  setSaved(false);
                  setAvatarUrl(event.target.value);
                }}
                error={fieldErrors.avatarUrl?.[0]}
                placeholder="https://…"
                hint="Optional HTTPS image URL. Uploading a photo or choosing a preset overrides this."
              />

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
                <button
                  type="button"
                  disabled={removePhoto.isPending || (!user.avatarUrl && !avatarPreset)}
                  onClick={() => {
                    removePhoto.mutate();
                    setAvatarPreset(null);
                    setAvatarUrl('');
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-flare transition hover:opacity-85 disabled:text-faint"
                >
                  <Trash2 size={14} /> Remove photo / preset
                </button>
                <button
                  disabled={profile.isPending}
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-signal px-5 text-sm font-semibold text-signal-ink shadow-sm transition hover:bg-signal-hover disabled:opacity-50"
                >
                  <Check size={16} />
                  {profile.isPending ? 'Saving…' : saved ? 'Saved' : 'Save changes'}
                </button>
              </div>
            </form>
          </div>

          <div className="mt-6 rounded-2xl border border-line bg-panel p-6 shadow-signal sm:p-8">
            <div className="flex items-start gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-signal-soft text-signal">
                <ShieldCheck size={18} />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-base font-bold text-foreground">Email & security</h2>
                {user.emailVerifiedAt ? (
                  <p className="mt-1 text-xs font-medium text-[var(--success)]">
                    Email verified · sending messages enabled
                  </p>
                ) : verificationEnabled ? (
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <p className="text-xs text-mist">Verify your email to confirm ownership.</p>
                    <button
                      type="button"
                      disabled={resend.isPending}
                      onClick={() => resend.mutate()}
                      className="rounded-lg border border-[var(--border-accent)] bg-signal-soft px-3 py-1.5 text-xs font-semibold text-signal transition hover:opacity-85 disabled:opacity-50"
                    >
                      {resend.isPending ? 'Sending…' : 'Resend verification email'}
                    </button>
                  </div>
                ) : (
                  <p className="mt-1 text-xs text-mist">
                    Email verification is optional and not enabled on this server.
                  </p>
                )}

                <form onSubmit={submitPassword} className="mt-5 grid gap-3 sm:grid-cols-3">
                  <ProfileField
                    label="Current password"
                    type="password"
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(event) => setCurrentPassword(event.target.value)}
                    required={false}
                  />
                  <ProfileField
                    label="New password"
                    type="password"
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.target.value)}
                    required={false}
                  />
                  <ProfileField
                    label="Confirm new password"
                    type="password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    required={false}
                  />
                  {passwordError && (
                    <p role="alert" className="text-xs text-[var(--danger-text)] sm:col-span-3">
                      {passwordError}
                    </p>
                  )}
                  <div className="sm:col-span-3">
                    <button
                      type="submit"
                      disabled={
                        changePassword.isPending ||
                        !currentPassword ||
                        !newPassword ||
                        !confirmPassword
                      }
                      className="h-9 rounded-xl border border-line bg-[var(--bg-input)] px-4 text-xs font-semibold text-foreground transition hover:border-[var(--border-accent)] hover:text-signal disabled:opacity-40"
                    >
                      {changePassword.isPending ? 'Updating…' : 'Change password'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

function ProfileField({
  label,
  error,
  hint,
  required = true,
  ...input
}: React.InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
}) {
  return (
    <label className="block text-sm font-medium text-secondary">
      {label}
      <input
        required={required}
        aria-invalid={Boolean(error)}
        className="mt-1.5 h-11 w-full rounded-xl border border-line bg-[var(--bg-input)] px-4 text-sm text-foreground outline-none transition placeholder:text-faint focus:border-signal/70 focus:ring-4 focus:ring-signal-soft"
        {...input}
      />
      {error ? (
        <span className="mt-1 block text-xs font-normal text-[var(--danger-text)]">{error}</span>
      ) : hint ? (
        <span className="mt-1 block text-xs font-normal text-mist">{hint}</span>
      ) : null}
    </label>
  );
}
