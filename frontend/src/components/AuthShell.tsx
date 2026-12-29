import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  Check,
  Eye,
  EyeOff,
  LockKeyhole,
  Moon,
  Radio,
  ShieldCheck,
  Sun,
  Waves,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { RequestError } from '../lib/api';
import { validateRegistration } from '../lib/validation';
import { Brand } from './Brand';

export function AuthShell({ mode }: { mode: 'login' | 'register' }) {
  const { user, login, register } = useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [passwordDraft, setPasswordDraft] = useState('');
  if (user) return <Navigate to="/messages" replace />;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setFieldErrors({});
    const data = new FormData(event.currentTarget);
    const email = String(data.get('email'));
    const password = String(data.get('password'));
    try {
      if (mode === 'login') {
        await login({ email, password });
      } else {
        const input = {
          email,
          password,
          username: String(data.get('username')),
          displayName: String(data.get('displayName')),
        };
        const clientErrors = validateRegistration(input);
        if (Object.keys(clientErrors).length > 0) {
          setFieldErrors(clientErrors);
          setError('Please fix the highlighted fields');
          setBusy(false);
          return;
        }
        await register(input);
      }
      const redirect = (location.state as { from?: string } | null)?.from ?? '/messages';
      navigate(redirect, { replace: true });
    } catch (caught) {
      if (caught instanceof RequestError) setFieldErrors(caught.fieldErrors ?? {});
      setError(caught instanceof Error ? caught.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  }

  const isRegister = mode === 'register';
  const first = (field: string) => fieldErrors[field]?.[0];
  return (
    <main className="min-h-screen bg-ink text-foreground transition-colors lg:grid lg:grid-cols-[1.08fr_.92fr]">
      <section className="relative hidden min-h-screen overflow-hidden border-r border-line bg-surface p-12 lg:flex lg:flex-col lg:justify-between">
        <div className="absolute inset-0 auth-grid opacity-70" />
        <div className="absolute inset-0 auth-glow" />
        <div className="relative flex items-center gap-3 font-display text-xl font-bold tracking-tight">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-signal text-signal-ink shadow-sm">
            <Radio size={20} strokeWidth={2.5} />
          </span>
          Tandem
        </div>

        <div className="relative max-w-xl">
          <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-[var(--border-accent)] bg-signal-soft px-3.5 py-1 font-mono text-[11px] uppercase tracking-[.22em] text-signal">
            <span className="h-1.5 w-1.5 rounded-full bg-signal" />
            Real-time messaging
          </p>
          <h1 className="font-display text-5xl font-extrabold leading-[1.06] tracking-[-.04em] text-foreground">
            Stay close to the work that’s moving.
          </h1>
          <p className="mt-6 max-w-lg text-lg leading-8 text-mist">
            A focused messaging workspace with instant delivery, live presence, reactions, rich
            attachments, and durable conversation history.
          </p>

          <div className="mt-10 rounded-2xl border border-line bg-panel/80 p-5 shadow-signal backdrop-blur-sm">
            <div className="flex items-start gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[var(--border-accent)] bg-signal-soft font-display text-xs font-bold text-signal">
                MC
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2">
                  <span className="text-sm font-semibold text-foreground">Maya Chen</span>
                  <span className="font-mono text-[10px] text-faint">Just now</span>
                </div>
                <p className="mt-1 text-sm text-secondary">
                  Redis adapter failover passed — all rooms reconnected seamlessly.
                </p>
                <div className="mt-2.5 flex gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-accent)] bg-signal-soft px-2 py-0.5 text-xs text-signal">
                    🔥 <span className="font-mono text-[10px]">3</span>
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-line bg-[var(--bg-input)] px-2 py-0.5 text-xs text-secondary">
                    👍 <span className="font-mono text-[10px]">2</span>
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="relative grid grid-cols-3 gap-5">
          {[
            { label: 'Durable Postgres', desc: 'Persisted before ack', Icon: ShieldCheck },
            { label: 'Live fan-out', desc: 'Socket.IO + Redis', Icon: Waves },
            { label: 'Session security', desc: 'HTTP-only & revoked', Icon: LockKeyhole },
          ].map(({ label, desc, Icon }) => (
            <div key={label} className="border-t border-line pt-4">
              <Icon className="mb-2 text-signal" size={18} />
              <p className="text-sm font-semibold text-foreground">{label}</p>
              <p className="mt-0.5 text-xs text-mist">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="relative flex min-h-screen items-center justify-center p-6 sm:p-10">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} theme`}
          title={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} theme`}
          className="absolute right-5 top-5 grid h-10 w-10 place-items-center rounded-xl border border-line bg-panel text-mist transition hover:bg-[var(--bg-hover)] hover:text-foreground"
        >
          {resolvedTheme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </button>

        <div className="w-full max-w-md">
          <div className="mb-10 lg:hidden">
            <Brand />
          </div>
          <p className="font-mono text-xs uppercase tracking-[.24em] text-signal">
            {isRegister ? 'Create your channel' : 'Welcome back'}
          </p>
          <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-foreground">
            {isRegister ? 'Join Tandem' : 'Sign in to Tandem'}
          </h2>
          <p className="mt-2 text-sm text-mist">
            {isRegister
              ? 'Your conversations, synced and ready.'
              : 'Pick up exactly where you left off.'}
          </p>
          <form className="mt-8 space-y-4" onSubmit={submit} noValidate>
            {isRegister && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Display name"
                  name="displayName"
                  autoComplete="name"
                  placeholder="Maya Chen"
                  error={first('displayName')}
                />
                <Field
                  label="Username"
                  name="username"
                  autoComplete="username"
                  placeholder="maya"
                  error={first('username')}
                />
              </div>
            )}
            <Field
              label="Email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@company.com"
              error={first('email')}
            />
            <label className="block text-sm font-medium text-secondary">
              Password
              <span className="relative mt-1.5 block">
                <input
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  placeholder="••••••••••"
                  aria-invalid={Boolean(first('password'))}
                  onChange={(event) => setPasswordDraft(event.target.value)}
                  className="h-11 w-full rounded-xl border border-line bg-[var(--bg-input)] px-4 pr-11 text-sm text-foreground outline-none transition placeholder:text-faint focus:border-signal/70 focus:ring-4 focus:ring-signal-soft"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-mist transition hover:text-foreground"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </span>
              {isRegister && (
                <span className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs font-normal text-mist">
                  {[
                    { label: '8+ characters', ok: passwordDraft.length >= 8 },
                    { label: 'A letter', ok: /[a-zA-Z]/.test(passwordDraft) },
                    { label: 'A number', ok: /[0-9]/.test(passwordDraft) },
                  ].map(({ label, ok }) => (
                    <span key={label} className={ok ? 'text-[var(--success)]' : ''}>
                      {ok ? '✓ ' : '• '}
                      {label}
                    </span>
                  ))}
                </span>
              )}
              {first('password') && (
                <span className="mt-1 block text-xs font-normal text-[var(--danger-text)]">
                  {first('password')}
                </span>
              )}
            </label>
            {error && (
              <div
                role="alert"
                className="rounded-xl border border-flare/30 bg-flare-soft px-4 py-3 text-sm text-[var(--danger-text)]"
              >
                {error}
              </div>
            )}
            <button
              disabled={busy}
              className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-signal text-sm font-semibold text-signal-ink shadow-sm transition hover:bg-signal-hover disabled:cursor-wait disabled:opacity-60"
            >
              {busy ? (
                'Connecting…'
              ) : isRegister ? (
                <>
                  <Check size={17} /> Create account
                </>
              ) : (
                'Continue'
              )}
            </button>
          </form>
          <p className="mt-7 text-center text-sm text-mist">
            {isRegister ? 'Already on Tandem?' : 'New to Tandem?'}{' '}
            <Link
              className="font-semibold text-foreground underline decoration-line-strong underline-offset-4 transition hover:text-signal hover:decoration-signal"
              to={isRegister ? '/login' : '/register'}
            >
              {isRegister ? 'Sign in' : 'Create an account'}
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}

function Field({
  label,
  error,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string }) {
  return (
    <label className="block text-sm font-medium text-secondary">
      {label}
      <input
        required
        aria-invalid={Boolean(error)}
        className="mt-1.5 h-11 w-full rounded-xl border border-line bg-[var(--bg-input)] px-4 text-sm text-foreground outline-none transition placeholder:text-faint focus:border-signal/70 focus:ring-4 focus:ring-signal-soft"
        {...props}
      />
      <span className="mt-1 block min-h-0 text-xs font-normal text-[var(--danger-text)]">
        {error ?? ''}
      </span>
    </label>
  );
}
