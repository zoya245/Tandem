import { useMutation, useQuery } from '@tanstack/react-query';
import { AlertCircle, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../lib/api';

export function EmailVerificationBanner() {
  const { user } = useAuth();
  const capabilities = useQuery({
    queryKey: ['capabilities'],
    queryFn: () =>
      api<{ emailVerificationEnabled: boolean; emailVerificationRequired: boolean }>('/api/config'),
  });
  const resend = useMutation({
    mutationFn: () =>
      api<{ sent: boolean; alreadyVerified?: boolean }>('/api/auth/resend-verification', {
        method: 'POST',
      }),
    onSuccess: (result) =>
      toast.success(result.alreadyVerified ? 'Already verified' : 'Verification email sent'),
    onError: (error: Error) => toast.error(error.message),
  });

  if (!user || user.emailVerifiedAt || !capabilities.data?.emailVerificationEnabled) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-accent)] bg-signal-soft px-4 py-2.5 text-xs text-foreground sm:px-6">
      <span className="flex items-center gap-2">
        <AlertCircle size={15} className="shrink-0 text-signal" />
        {capabilities.data.emailVerificationRequired
          ? 'Verify your email to start sending messages.'
          : 'Verify your email to confirm ownership of your account.'}
      </span>
      <span className="flex items-center gap-3">
        <button
          type="button"
          disabled={resend.isPending}
          onClick={() => resend.mutate()}
          className="font-semibold text-signal transition hover:opacity-85 disabled:opacity-50"
        >
          {resend.isPending ? 'Sending…' : 'Resend email'}
        </button>
        <Link to="/profile" className="inline-flex items-center gap-1 font-semibold text-signal">
          Details <ArrowRight size={13} />
        </Link>
      </span>
    </div>
  );
}
