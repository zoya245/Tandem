import { useState } from 'react';
import { Bell, Laptop, Moon, ShieldCheck, Sun, Volume2 } from 'lucide-react';
import { AppNav } from '../components/AppNav';
import { useTheme, type ThemePreference } from '../contexts/ThemeContext';

const THEME_OPTIONS: Array<{
  id: ThemePreference;
  label: string;
  description: string;
  Icon: typeof Moon;
}> = [
  { id: 'dark', label: 'Dark', description: 'Low-glare charcoal & teal', Icon: Moon },
  { id: 'light', label: 'Light', description: 'Bright, crisp daylight', Icon: Sun },
  { id: 'system', label: 'System', description: 'Match OS preference', Icon: Laptop },
];

export function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const [sounds, setSounds] = useState(() => localStorage.getItem('relay:sounds') !== 'off');
  const [notifications, setNotifications] = useState(
    () => localStorage.getItem('relay:notifications') === 'on',
  );
  const setPreference = async (key: string, value: boolean, setter: (value: boolean) => void) => {
    if (key === 'relay:notifications' && value)
      value = 'Notification' in window && (await Notification.requestPermission()) === 'granted';
    setter(value);
    localStorage.setItem(key, value ? 'on' : 'off');
  };

  return (
    <main className="flex min-h-screen bg-ink text-foreground transition-colors">
      <AppNav />
      <section className="w-full pt-16 lg:pt-0">
        <div className="mx-auto max-w-3xl px-6 py-10 sm:py-14">
          <p className="font-mono text-[11px] uppercase tracking-[.22em] text-signal">Preferences</p>
          <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight">Settings</h1>
          <p className="mt-1.5 text-sm text-mist">Tune the signal without losing the thread.</p>

          <div className="mt-8 space-y-6">
            <section className="overflow-hidden rounded-2xl border border-line bg-panel shadow-signal">
              <div className="border-b border-line px-6 py-4">
                <h2 className="font-display text-base font-bold text-foreground">Appearance</h2>
                <p className="mt-0.5 text-xs text-mist">
                  Choose how Tandem looks. Your preference persists across refreshes.
                </p>
              </div>
              <div className="grid gap-3 p-5 sm:grid-cols-3 sm:p-6" role="radiogroup" aria-label="Theme">
                {THEME_OPTIONS.map(({ id, label, description, Icon }) => {
                  const selected = theme === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setTheme(id)}
                      className={`flex flex-col items-start rounded-xl border p-4 text-left transition ${
                        selected
                          ? 'border-[var(--border-accent)] bg-signal-soft ring-1 ring-[var(--border-accent)]'
                          : 'border-line bg-[var(--bg-input)] hover:bg-[var(--bg-hover)]'
                      }`}
                    >
                      <span
                        className={`grid h-9 w-9 place-items-center rounded-lg ${
                          selected
                            ? 'bg-signal text-signal-ink'
                            : 'bg-[var(--bg-elevated)] text-mist'
                        }`}
                      >
                        <Icon size={17} />
                      </span>
                      <span className="mt-3 text-sm font-semibold text-foreground">{label}</span>
                      <span className="mt-0.5 text-xs text-mist">{description}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="overflow-hidden rounded-2xl border border-line bg-panel shadow-signal">
              <div className="border-b border-line px-6 py-4">
                <h2 className="font-display text-base font-bold text-foreground">Notifications</h2>
                <p className="mt-0.5 text-xs text-mist">Control alerts when messages arrive.</p>
              </div>
              <Setting
                icon={Volume2}
                title="Message sounds"
                description="Play a subtle chime for incoming messages."
                value={sounds}
                onChange={(value) => {
                  void setPreference('relay:sounds', value, setSounds);
                }}
              />
              <Setting
                icon={Bell}
                title="Desktop notifications"
                description="Show notifications when Tandem is in the background."
                value={notifications}
                onChange={(value) => {
                  void setPreference('relay:notifications', value, setNotifications);
                }}
              />
            </section>

            <section className="flex gap-4 rounded-2xl border border-line bg-panel p-5 shadow-signal sm:p-6">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-signal-soft text-signal">
                <ShieldCheck size={19} />
              </span>
              <div>
                <h2 className="font-semibold text-foreground">Session security</h2>
                <p className="mt-1 text-sm leading-6 text-mist">
                  Your sign-in uses a signed, HTTP-only session cookie. Logging out revokes that
                  session on every backend replica.
                </p>
              </div>
            </section>
          </div>
        </div>
      </section>
    </main>
  );
}

function Setting({
  icon: Icon,
  title,
  description,
  value,
  onChange,
}: {
  icon: typeof Bell;
  title: string;
  description: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-center gap-4 border-t border-line p-5 first:border-t-0 sm:p-6">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[var(--bg-elevated)] text-signal">
        <Icon size={18} />
      </span>
      <div className="min-w-0 flex-1">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        <p className="mt-0.5 text-xs text-mist">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={value}
        aria-label={title}
        onClick={() => onChange(!value)}
        className={`relative h-7 w-12 shrink-0 rounded-full transition ${
          value ? 'bg-signal' : 'bg-[var(--bg-elevated)] ring-1 ring-line'
        }`}
      >
        <span
          className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${
            value ? 'left-6' : 'left-1'
          }`}
        />
      </button>
    </div>
  );
}
