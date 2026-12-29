import { useEffect, useMemo, useRef, useState } from 'react';
import { Clock, Search, X } from 'lucide-react';
import {
  ALL_EMOJIS,
  EMOJI_CATEGORIES,
  getRecentEmojis,
  recordRecentEmoji,
} from '../lib/emojis';

export function EmojiPicker({
  onSelect,
  onClose,
  align = 'left',
  title = 'Choose an emoji',
}: {
  onSelect: (emoji: string) => void;
  onClose: () => void;
  align?: 'left' | 'right';
  title?: string;
}) {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('recent');
  const [recent, setRecent] = useState<string[]>(() => getRecentEmojis());
  const panelRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    searchRef.current?.focus();
    const onPointerDown = (event: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(event.target as Node)) onClose();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  const filtered = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return null;
    return ALL_EMOJIS.filter(
      (item) =>
        item.name.includes(trimmed) ||
        item.keywords.some((keyword) => keyword.includes(trimmed)) ||
        item.emoji === trimmed,
    );
  }, [query]);

  function choose(emoji: string) {
    setRecent(recordRecentEmoji(emoji));
    onSelect(emoji);
  }

  const activeItems =
    activeCategory === 'recent'
      ? recent.map((emoji) => ({ emoji, name: emoji }))
      : (EMOJI_CATEGORIES.find((category) => category.id === activeCategory)?.emojis ?? []);

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label={title}
      className={`animate-pop absolute bottom-full z-40 mb-2 w-[310px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-line bg-panel shadow-popover ${
        align === 'right' ? 'right-0' : 'left-0'
      }`}
    >
      <div className="border-b border-line p-2.5">
        <label className="relative flex items-center">
          <Search size={14} className="pointer-events-none absolute left-3 text-mist" />
          <input
            ref={searchRef}
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search emojis…"
            aria-label="Search emojis"
            className="h-9 w-full rounded-xl border border-line bg-[var(--bg-input)] pl-8 pr-8 text-sm text-foreground outline-none transition placeholder:text-faint focus:border-signal/60"
          />
          {query && (
            <button
              type="button"
              aria-label="Clear emoji search"
              onClick={() => setQuery('')}
              className="absolute right-2 grid h-5 w-5 place-items-center rounded-md text-mist hover:bg-[var(--bg-hover)] hover:text-foreground"
            >
              <X size={12} />
            </button>
          )}
        </label>
        {!filtered && (
          <div className="mt-2 flex items-center gap-1" role="tablist" aria-label="Emoji categories">
            <button
              type="button"
              role="tab"
              aria-selected={activeCategory === 'recent'}
              title="Frequently used"
              onClick={() => setActiveCategory('recent')}
              className={`grid h-8 flex-1 place-items-center rounded-lg text-sm transition ${
                activeCategory === 'recent'
                  ? 'bg-signal-soft text-signal'
                  : 'text-mist hover:bg-[var(--bg-hover)] hover:text-foreground'
              }`}
            >
              <Clock size={15} />
            </button>
            {EMOJI_CATEGORIES.map((category) => (
              <button
                key={category.id}
                type="button"
                role="tab"
                aria-selected={activeCategory === category.id}
                title={category.label}
                onClick={() => setActiveCategory(category.id)}
                className={`grid h-8 flex-1 place-items-center rounded-lg text-base transition ${
                  activeCategory === category.id
                    ? 'bg-signal-soft ring-1 ring-[var(--border-accent)]'
                    : 'hover:bg-[var(--bg-hover)]'
                }`}
              >
                {category.icon}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="max-h-56 overflow-y-auto p-2.5">
        <p className="mb-1.5 px-1 text-[11px] font-medium uppercase tracking-wider text-faint">
          {filtered
            ? `Results (${filtered.length})`
            : activeCategory === 'recent'
              ? 'Frequently used'
              : EMOJI_CATEGORIES.find((category) => category.id === activeCategory)?.label}
        </p>
        {filtered ? (
          filtered.length > 0 ? (
            <div className="grid grid-cols-7 gap-1">
              {filtered.map((item) => (
                <button
                  key={item.emoji}
                  type="button"
                  title={item.name}
                  aria-label={item.name}
                  onClick={() => choose(item.emoji)}
                  className="grid h-9 w-9 place-items-center rounded-lg text-xl transition hover:scale-110 hover:bg-[var(--bg-hover)]"
                >
                  {item.emoji}
                </button>
              ))}
            </div>
          ) : (
            <p className="py-6 text-center text-xs text-mist">No emojis match “{query}”.</p>
          )
        ) : (
          <div className="grid grid-cols-7 gap-1">
            {activeItems.map((item, idx) => (
              <button
                key={`${item.emoji}-${idx}`}
                type="button"
                title={item.name}
                aria-label={`Insert ${item.emoji}`}
                onClick={() => choose(item.emoji)}
                className="grid h-9 w-9 place-items-center rounded-lg text-xl transition hover:scale-110 hover:bg-[var(--bg-hover)]"
              >
                {item.emoji}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
