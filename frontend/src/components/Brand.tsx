import { Radio } from 'lucide-react';

export function Brand({ size = 'md' }: { size?: 'sm' | 'md' }) {
  return (
    <div
      className={`flex items-center gap-2.5 font-display font-bold tracking-tight text-foreground ${
        size === 'sm' ? 'text-lg' : 'text-xl'
      }`}
    >
      <span
        className={`grid place-items-center rounded-xl bg-signal text-signal-ink shadow-sm ${
          size === 'sm' ? 'h-8 w-8' : 'h-9 w-9'
        }`}
      >
        <Radio size={size === 'sm' ? 17 : 20} strokeWidth={2.5} />
      </span>
      Tandem
    </div>
  );
}
