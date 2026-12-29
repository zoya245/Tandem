import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider, useTheme } from '../contexts/ThemeContext';
import { fileTypeLabel, MAX_ATTACHMENT_SIZE, validateAttachmentFile } from '../lib/attachments';
import { recordRecentEmoji, getRecentEmojis } from '../lib/emojis';
import { SettingsPage } from '../pages/SettingsPage';

vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({
    user: {
      id: 'alice',
      username: 'alice',
      displayName: 'Alice',
      email: 'alice@example.com',
      avatarUrl: null,
      lastSeenAt: null,
      createdAt: '2026-10-05T10:00:00Z',
    },
    logout: vi.fn().mockResolvedValue(undefined),
  }),
}));

function ThemeReadout() {
  const { theme, resolvedTheme } = useTheme();
  return (
    <p data-testid="theme-state">
      {theme}:{resolvedTheme}
    </p>
  );
}

beforeEach(() => {
  localStorage.clear();
  document.documentElement.dataset.theme = 'dark';
});

describe('Theme switching', () => {
  it('defaults to dark, switches to light, and persists in localStorage', () => {
    render(
      <ThemeProvider>
        <MemoryRouter>
          <SettingsPage />
          <ThemeReadout />
        </MemoryRouter>
      </ThemeProvider>,
    );

    expect(screen.getByTestId('theme-state').textContent).toBe('dark:dark');
    fireEvent.click(screen.getByRole('radio', { name: /Light/i }));
    expect(screen.getByTestId('theme-state').textContent).toBe('light:light');
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(localStorage.getItem('relay:theme')).toBe('light');
  });

  it('restores a persisted theme preference on mount', () => {
    localStorage.setItem('relay:theme', 'light');
    render(
      <ThemeProvider>
        <ThemeReadout />
      </ThemeProvider>,
    );
    expect(screen.getByTestId('theme-state').textContent).toBe('light:light');
    expect(document.documentElement.dataset.theme).toBe('light');
  });
});

describe('Recent emojis', () => {
  it('records newly used emojis at the front without duplicates', () => {
    recordRecentEmoji('🚀');
    recordRecentEmoji('🎉');
    recordRecentEmoji('🚀');
    const recent = getRecentEmojis();
    expect(recent[0]).toBe('🚀');
    expect(recent[1]).toBe('🎉');
    expect(recent.filter((e) => e === '🚀')).toHaveLength(1);
  });
});

describe('Attachment validation', () => {
  it('accepts valid images and PDFs and rejects unsupported or oversized files', () => {
    const validPdf = new File(['%PDF-1.4'], 'notes.pdf', { type: 'application/pdf' });
    expect(validateAttachmentFile(validPdf)).toBeNull();
    expect(fileTypeLabel('application/pdf')).toBe('PDF');

    const badSvg = new File(['<svg/>'], 'xss.svg', { type: 'image/svg+xml' });
    expect(validateAttachmentFile(badSvg)).toContain('unsupported file type');

    const empty = new File([], 'empty.txt', { type: 'text/plain' });
    expect(validateAttachmentFile(empty)).toContain('empty');

    const oversized = new File([new Uint8Array(MAX_ATTACHMENT_SIZE + 1)], 'huge.png', {
      type: 'image/png',
    });
    expect(validateAttachmentFile(oversized)).toContain('10 MB');
  });
});
