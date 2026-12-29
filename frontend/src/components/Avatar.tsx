import { useState } from 'react';
import { avatarPresetStyle } from '../lib/avatars';
import { initials } from '../lib/format';
import type { User } from '../types';

export function Avatar({
  user,
  size = 'md',
  online,
  avatarPreset,
  className = '',
}: {
  user: Pick<User, 'displayName' | 'avatarUrl'> & { avatarPreset?: string | null };
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  online?: boolean;
  avatarPreset?: string | null;
  className?: string;
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const preset = avatarPresetStyle(avatarPreset ?? user.avatarPreset);
  const classes =
    size === 'xs'
      ? 'h-6 w-6 text-[10px] rounded-lg'
      : size === 'sm'
        ? 'h-8 w-8 text-xs rounded-xl'
        : size === 'lg'
          ? 'h-14 w-14 text-lg rounded-2xl'
          : size === 'xl'
            ? 'h-20 w-20 text-2xl rounded-2xl'
            : 'h-10 w-10 text-sm rounded-xl';

  const dotSize =
    size === 'lg' || size === 'xl'
      ? 'h-3.5 w-3.5 border-[3px]'
      : size === 'sm' || size === 'xs'
        ? 'h-2.5 w-2.5 border-2'
        : 'h-3 w-3 border-2';

  const showImage = Boolean(user.avatarUrl) && failedUrl !== user.avatarUrl;

  return (
    <span className={`relative inline-flex shrink-0 ${className}`}>
      {showImage ? (
        <img
          src={user.avatarUrl!}
          alt=""
          onError={() => setFailedUrl(user.avatarUrl)}
          className={`${classes} border border-line object-cover`}
        />
      ) : (
        <span
          aria-hidden="true"
          style={
            preset
              ? { background: preset.background, color: preset.color, borderColor: 'transparent' }
              : undefined
          }
          className={`${classes} grid shrink-0 place-items-center border font-display font-bold ${
            preset ? '' : 'border-[var(--border-accent)] bg-signal-soft text-signal'
          }`}
        >
          {initials(user)}
        </span>
      )}
      {online !== undefined && (
        <span
          aria-hidden="true"
          className={`absolute -bottom-0.5 -right-0.5 rounded-full border-surface ${dotSize} ${
            online ? 'bg-[var(--success)]' : 'bg-faint'
          }`}
        />
      )}
    </span>
  );
}
