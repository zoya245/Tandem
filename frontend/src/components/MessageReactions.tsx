import { useMemo } from 'react';
import type { MessageReaction } from '../types';

type ReactionGroup = {
  emoji: string;
  count: number;
  reactedByMe: boolean;
  users: string[];
};

export function MessageReactions({
  reactions,
  currentUserId,
  mine,
  onToggle,
}: {
  reactions: MessageReaction[];
  currentUserId: string;
  mine: boolean;
  onToggle: (emoji: string, alreadyReacted: boolean) => void;
}) {
  const groups = useMemo<ReactionGroup[]>(() => {
    const map = new Map<string, ReactionGroup>();
    for (const reaction of reactions) {
      const existing = map.get(reaction.emoji) ?? {
        emoji: reaction.emoji,
        count: 0,
        reactedByMe: false,
        users: [],
      };
      existing.count += 1;
      if (reaction.userId === currentUserId) {
        existing.reactedByMe = true;
        existing.users.unshift('You');
      } else {
        existing.users.push(reaction.user?.displayName ?? reaction.user?.username ?? 'Member');
      }
      map.set(reaction.emoji, existing);
    }
    return [...map.values()];
  }, [reactions, currentUserId]);

  if (!groups.length) return null;

  return (
    <div
      className={`mt-1.5 flex flex-wrap gap-1 ${mine ? 'justify-end' : 'justify-start'}`}
      aria-label="Message reactions"
    >
      {groups.map((group) => {
        const label = group.users.join(', ');
        return (
          <div key={group.emoji} className="group/react relative">
            <button
              type="button"
              onClick={() => onToggle(group.emoji, group.reactedByMe)}
              aria-pressed={group.reactedByMe}
              aria-label={`${group.emoji} ${group.count} reaction${group.count === 1 ? '' : 's'} by ${label}`}
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs transition hover:scale-105 ${
                group.reactedByMe
                  ? 'border-[var(--border-accent)] bg-signal-soft text-signal shadow-sm'
                  : 'border-line bg-panel text-secondary hover:border-[var(--border-accent)] hover:text-foreground'
              }`}
            >
              <span className="leading-none">{group.emoji}</span>
              <span className="font-mono text-[11px] font-medium tabular-nums">
                {group.count}
              </span>
            </button>
            <div
              role="tooltip"
              className={`pointer-events-none invisible absolute bottom-full z-30 mb-1.5 w-max max-w-[200px] truncate rounded-lg border border-line bg-elevated px-2.5 py-1 text-[11px] font-medium text-foreground opacity-0 shadow-popover transition group-hover/react:visible group-hover/react:opacity-100 ${
                mine ? 'right-0' : 'left-0'
              }`}
            >
              {label}
            </div>
          </div>
        );
      })}
    </div>
  );
}
