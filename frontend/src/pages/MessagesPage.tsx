import { Lock, MessageSquareText, Plus, Sparkles, Zap } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { AppNav } from '../components/AppNav';
import { ChatPanel } from '../components/ChatPanel';
import { ConversationList } from '../components/ConversationList';
import { EmailVerificationBanner } from '../components/EmailVerificationBanner';

export function MessagesPage() {
  const { conversationId } = useParams();
  const navigate = useNavigate();
  return (
    <main className="flex h-screen overflow-hidden bg-ink text-foreground transition-colors">
      <AppNav />
      <div className="flex min-w-0 flex-1 flex-col pt-16 lg:pt-0">
        <EmailVerificationBanner />
        <div className="flex min-w-0 flex-1">
          <ConversationList mobileHidden={Boolean(conversationId)} />
        {conversationId ? (
          <ChatPanel
            key={conversationId}
            conversationId={conversationId}
            onBack={() => navigate('/messages')}
          />
        ) : (
          <section className="relative hidden min-w-0 flex-1 place-items-center overflow-hidden bg-ink md:grid">
            <div className="pointer-events-none absolute inset-0 auth-grid opacity-40" />
            <div className="pointer-events-none absolute inset-0 auth-glow opacity-70" />
            <div className="relative max-w-md px-8 text-center">
              <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl border border-[var(--border-accent)] bg-signal-soft text-signal shadow-sm">
                <MessageSquareText size={28} />
              </span>
              <h2 className="mt-6 font-display text-2xl font-bold tracking-tight text-foreground">
                Choose a conversation
              </h2>
              <p className="mt-2 text-sm leading-6 text-mist">
                Select a thread on the left or start a new direct or group conversation. Everything
                stays synced across reconnects and devices.
              </p>
              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event('relay:new-conversation'))}
                className="mt-6 inline-flex h-10 items-center gap-2 rounded-xl bg-signal px-5 text-sm font-semibold text-signal-ink shadow-sm transition hover:bg-signal-hover"
              >
                <Plus size={16} strokeWidth={2.5} />
                New conversation
              </button>
              <div className="mt-10 grid grid-cols-3 gap-3 text-left">
                {[
                  { icon: Zap, label: 'Real-time', desc: 'Redis Socket.IO' },
                  { icon: Sparkles, label: 'Reactions', desc: 'Emoji & replies' },
                  { icon: Lock, label: 'Private', desc: 'Member scoped' },
                ].map(({ icon: Icon, label, desc }) => (
                  <div
                    key={label}
                    className="rounded-xl border border-line bg-panel/70 p-3 backdrop-blur-sm"
                  >
                    <Icon size={15} className="text-signal" />
                    <p className="mt-2 text-xs font-semibold text-foreground">{label}</p>
                    <p className="text-[11px] text-mist">{desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}
        </div>
      </div>
    </main>
  );
}
