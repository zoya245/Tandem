import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProfilePage } from './ProfilePage';
import { SavedMessagesPage } from './SavedMessagesPage';
import { VerifyEmailPage } from './VerifyEmailPage';

const alice = {
  id: 'alice',
  username: 'alice',
  displayName: 'Alice Chen',
  email: 'alice@example.com',
  avatarUrl: null,
  avatarPreset: null,
  bio: null,
  emailVerifiedAt: null,
  lastSeenAt: null,
  createdAt: '2026-10-05T10:00:00Z',
};
vi.mock('../contexts/AuthContext', () => ({ useAuth: () => ({ user: alice }) }));

const savedMessage = {
  id: 'm1',
  clientMessageId: 'original',
  conversationId: 'c1',
  senderId: 'bob',
  sender: { ...alice, id: 'bob', displayName: 'Bob Lee' },
  content: 'Pinned note',
  type: 'TEXT',
  replyToMessageId: null,
  replyTo: null,
  receipts: [],
  attachments: [],
  reactions: [],
  conversation: {
    id: 'c1',
    type: 'DIRECT',
    name: null,
    members: [
      { id: 'mem1', userId: 'alice', role: 'MEMBER', user: alice },
      { id: 'mem2', userId: 'bob', role: 'MEMBER', user: { ...alice, id: 'bob', displayName: 'Bob Lee' } },
    ],
  },
  createdAt: '2026-10-05T10:00:00Z',
  updatedAt: '2026-10-05T10:00:00Z',
  deletedAt: null,
  bookmarkedAt: '2026-10-05T10:01:00Z',
};

function mount(element: React.ReactNode, initialEntry = '/profile') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[initialEntry]}>{element}</MemoryRouter>
    </QueryClientProvider>,
  );
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string, init?: RequestInit) => {
      if (input.endsWith('/api/config'))
        return json({ emailVerificationEnabled: false, emailVerificationRequired: false });
      if (input.endsWith('/api/users/me') && init?.method === 'PATCH')
        return json({ user: { ...alice, ...JSON.parse(String(init.body)) } });
      if (input.endsWith('/api/messages/bookmarks')) return json({ messages: [savedMessage] });
      if (input.includes('/api/messages/m1/bookmark') && init?.method === 'DELETE')
        return json({ messageId: 'm1', bookmarked: false });
      if (input.endsWith('/api/auth/verify-email') && init?.method === 'POST')
        return json({ verified: true });
      return json({});
    }),
  );
});

afterEach(() => vi.unstubAllGlobals());

describe('Tandem profile, bookmarks, and verification', () => {
  it('saves bio and avatar preset from the profile editor', async () => {
    mount(<ProfilePage />);
    await screen.findByText('How people recognize you across Tandem.');
    fireEvent.change(screen.getByLabelText('Bio'), { target: { value: 'Design lead' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ocean preset' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() =>
      expect(fetch).toHaveBeenCalledWith(
        '/api/users/me',
        expect.objectContaining({
          method: 'PATCH',
          body: expect.stringContaining('"avatarPreset":"ocean"'),
        }),
      ),
    );
    expect(screen.getByRole('button', { name: 'Ocean preset' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
  });

  it('shows saved messages and removes a bookmark', async () => {
    mount(<SavedMessagesPage />, '/saved');
    await screen.findByText('Pinned note');
    expect(screen.getAllByText('Bob Lee').length).toBeGreaterThanOrEqual(1);
    fireEvent.click(screen.getByRole('button', { name: 'Remove bookmark' }));
    await waitFor(() =>
      expect(fetch).toHaveBeenCalledWith(
        '/api/messages/m1/bookmark',
        expect.objectContaining({ method: 'DELETE' }),
      ),
    );
  });

  it('verifies an email token from the link', async () => {
    mount(<VerifyEmailPage />, '/verify-email?token=abc123');
    await screen.findByText('Email verified');
    expect(fetch).toHaveBeenCalledWith(
      '/api/auth/verify-email',
      expect.objectContaining({ method: 'POST', body: JSON.stringify({ token: 'abc123' }) }),
    );
  });
});
