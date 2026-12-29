import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: 'var(--bg-app)',
        surface: 'var(--bg-surface)',
        panel: 'var(--bg-panel)',
        elevated: 'var(--bg-elevated)',
        line: 'var(--border-subtle)',
        'line-strong': 'var(--border-strong)',
        foreground: 'var(--text-primary)',
        secondary: 'var(--text-secondary)',
        mist: 'var(--text-muted)',
        faint: 'var(--text-faint)',
        signal: 'var(--accent)',
        'signal-hover': 'var(--accent-hover)',
        'signal-soft': 'var(--accent-soft)',
        'signal-ink': 'var(--accent-contrast)',
        flare: 'var(--danger)',
        'flare-soft': 'var(--danger-soft)',
        'bubble-in': 'var(--bubble-incoming)',
        'bubble-out': 'var(--bubble-outgoing)',
        'bubble-out-ink': 'var(--bubble-outgoing-text)',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui'],
        display: ['Manrope', 'Inter', 'ui-sans-serif'],
      },
      boxShadow: {
        signal: 'var(--shadow-panel)',
        popover: 'var(--shadow-popover)',
        bubble: 'var(--shadow-bubble)',
        composer: 'var(--shadow-composer)',
      },
    },
  },
  plugins: [],
} satisfies Config;
