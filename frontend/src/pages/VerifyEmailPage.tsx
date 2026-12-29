import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import { CheckCircle2, LoaderCircle, Mail, ShieldAlert } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { Brand } from '../components/Brand';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../lib/api';

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const token = searchParams.get('token') ?? '';
  const [manualToken, setManualToken] = useState('');
  const [verified, setVerified] = useState(false);
  const [error, setError] = useState('');
  const submitted = useRef(false);

  const verify = useMutation({
    mutationFn: (value: string) =>
      api<{ verified: boolean }>('/api/auth/verify-email', {
        method: 'POST',
        body: JSON.stringify({ token: value }),
      }),
    onSuccess: () => {
      setVerified(true);
      setError('');
    },
    onError: (caught: Error) => {
      setError(caught.message);
      setVerified(false);
    },
  });

  useEffect(() => {
    if (!token || submitted.current) return;
    submitted.current = true;
    verify.mutate(token);
  }, [token, verify]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = (manualToken.trim() || token).trim();
    if (!value) {
      setError('Enter the verification token from your email');
      return;
    }
    verify.mutate(value);
  }

  return (
    <main className="grid min-h-screen place-items-center bg-ink px-6 py-12 text-foreground">
      <section className="w-full max-w-md rounded-2xl border border-line bg-panel p-8 shadow-signal">
        <Brand />
        <div className="mt-8 flex flex-col items-center text-center">
          {verified ? (
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-signal-soft text-signal">
              <CheckCircle2 size={24} />
            </span>
          ) : (
            <span className="grid h-12 w-12 place-items-center rounded-2xl border border-line bg-[var(--bg-input)] text-signal">
              <Mail size={22} />
            </span>
          )}
          <h1 className="mt-4 font-display text-2xl font-bold tracking-tight">
            {verified ? 'Email verified' : 'Verify your email'}
          </h1>
          <p className="mt-2 text-sm leading-6 text-mist">
            {verified
              ? 'Your address is confirmed. You can now send messages and start conversations.'
              : 'Open the verification link from your email, or paste the token below.'}
          </p>
        </div>

        {verify.isPending && !verified && (
          <p className="mt-6 flex items-center justify-center gap-2 text-sm text-mist">
            <LoaderCircle size={16} className="animate-spin text-signal" /> Verifying…
          </p>
        )}

        {error && (
          <p
            role="alert"
            className="mt-6 flex items-start gap-2 rounded-xl border border-flare/30 bg-flare-soft px-4 py-3 text-sm text-[var(--danger-text)]"
          >
            <ShieldAlert size={16} className="mt-0.5 shrink-0" />
            {error}
          </p>
        )}

        {!verified && !verify.isPending && (
          <form onSubmit={submit} className="mt-6 space-y-3">
            <label className="block text-sm font-medium text-secondary">
              Verification token
              <input
                value={manualToken}
                onChange={(event) => setManualToken(event.target.value)}
                placeholder="Paste your token"
                className="mt-1.5 h-11 w-full rounded-xl border border-line bg-[var(--bg-input)] px-4 text-sm text-foreground outline-none placeholder:text-faint focus:border-signal/70 focus:ring-4 focus:ring-signal-soft"
              />
            </label>
            <button
              type="submit"
              className="h-11 w-full rounded-xl bg-signal text-sm font-semibold text-signal-ink transition hover:bg-signal-hover"
            >
              Verify email
            </button>
            {user && (
              <Link
                to="/profile"
                className="block text-center text-xs font-medium text-mist transition hover:text-signal"
              >
                Back to profile to resend the email
              </Link>
            )}
          </form>
        )}

        <Link
          to={user ? '/messages' : '/login'}
          className="mt-6 block text-center text-sm font-semibold text-signal transition hover:opacity-85"
        >
          {verified ? 'Continue to Tandem' : 'Back to Tandem'}
        </Link>
      </section>
    </main>
  );
}
