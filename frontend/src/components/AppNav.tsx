import { Bookmark, LogOut, MessageSquare, Moon, Radio, Settings, Sun, UserRound } from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { replaceWithLogin } from '../lib/navigation';
import { Avatar } from './Avatar';
import { Brand } from './Brand';

export function AppNav() {
  const { user, logout } = useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();
  if (!user) return null;
  const items = [
    ['/messages', MessageSquare, 'Messages'],
    ['/saved', Bookmark, 'Saved'],
    ['/profile', UserRound, 'Profile'],
    ['/settings', Settings, 'Settings'],
  ] as const;

  return (
    <aside className="flex h-16 shrink-0 items-center border-b border-line bg-[var(--bg-rail)] px-4 transition-colors lg:h-screen lg:w-[76px] lg:flex-col lg:border-b-0 lg:border-r lg:px-0 lg:py-5">
      <div className="lg:hidden">
        <Brand size="sm" />
      </div>
      <Link
        to="/messages"
        title="Tandem"
        className="hidden h-10 w-10 place-items-center rounded-xl bg-signal text-signal-ink shadow-sm transition hover:bg-signal-hover lg:grid"
      >
        <Radio size={20} strokeWidth={2.5} />
        <span className="sr-only">Tandem home</span>
      </Link>

      <nav
        aria-label="Primary"
        className="ml-auto flex items-center gap-1 lg:ml-0 lg:mt-10 lg:flex-col lg:gap-2"
      >
        {items.map(([href, Icon, label]) => (
          <NavLink
            key={href}
            to={href}
            title={label}
            className={({ isActive }) =>
              `relative grid h-10 w-10 place-items-center rounded-xl transition ${
                isActive
                  ? 'bg-signal-soft text-signal'
                  : 'text-mist hover:bg-[var(--bg-hover)] hover:text-foreground'
              }`
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="hidden lg:block absolute -left-[18px] h-5 w-1 rounded-r-full bg-signal"
                  />
                )}
                <Icon size={19} strokeWidth={isActive ? 2.25 : 2} />
                <span className="sr-only">{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="ml-2 flex items-center gap-1.5 lg:ml-0 lg:mt-auto lg:flex-col lg:gap-2.5">
        <button
          type="button"
          onClick={toggleTheme}
          title={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} theme`}
          aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} theme`}
          className="grid h-10 w-10 place-items-center rounded-xl text-mist transition hover:bg-[var(--bg-hover)] hover:text-foreground"
        >
          {resolvedTheme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </button>

        <Link
          to="/profile"
          title={`${user.displayName} (@${user.username})`}
          className="rounded-xl transition hover:opacity-90"
        >
          <Avatar user={user} size="sm" />
        </Link>

        <button
          type="button"
          title="Log out"
          onClick={() =>
            void logout()
              .then(replaceWithLogin)
              .catch((error: Error) => toast.error(error.message))
          }
          className="grid h-10 w-10 place-items-center rounded-xl text-mist transition hover:bg-flare-soft hover:text-flare"
        >
          <LogOut size={18} />
          <span className="sr-only">Log out</span>
        </button>
      </div>
    </aside>
  );
}
