import { expect, it } from 'vitest';
import {
  attachmentSchema,
  attachmentUrlQuerySchema,
  createMessageSchema,
  editMessageSchema,
  reactionEmojiSchema,
} from '../src/validators/messages.js';

it.each([
  { operation: 'creating', schema: createMessageSchema },
  { operation: 'editing', schema: editMessageSchema },
])('rejects whitespace-only content when $operation a message', ({ schema }) => {
  const result = schema.safeParse({ clientMessageId: 'test-message', content: ' \t\n ' });

  expect(result).toMatchObject({
    success: false,
    error: { issues: [{ path: ['content'], code: 'too_small' }] },
  });
});

it('trims surrounding whitespace without changing the message body', () => {
  const message = createMessageSchema.parse({
    clientMessageId: 'test-message',
    content: ' \tHello,  Relay!\n ',
  });

  expect(message.content).toBe('Hello,  Relay!');
});

it.each(['❤️', '😂', '👍', '🔥', '😮', '😢', '🎉', '👏', '💯'])(
  'accepts valid emoji reaction %s',
  (emoji) => {
    expect(reactionEmojiSchema.safeParse(emoji).success).toBe(true);
  },
);

it.each(['', '   ', 'hello', '123', '<script>', '👍 hi', 'a'.repeat(20)])(
  'rejects invalid reaction value %j',
  (value) => {
    expect(reactionEmojiSchema.safeParse(value).success).toBe(false);
  },
);

it('validates attachment MIME types and size limits', () => {
  expect(
    attachmentSchema.safeParse({
      fileName: 'diagram.pdf',
      mimeType: 'application/pdf',
      fileSize: 2048,
      storageKey: 'users/u1/abc-diagram.pdf',
    }).success,
  ).toBe(true);

  expect(
    attachmentSchema.safeParse({
      fileName: 'photo.gif',
      mimeType: 'image/gif',
      fileSize: 1024,
      storageKey: 'users/u1/abc-photo.gif',
    }).success,
  ).toBe(true);

  expect(
    attachmentSchema.safeParse({
      fileName: 'evil.svg',
      mimeType: 'image/svg+xml',
      fileSize: 100,
      storageKey: 'users/u1/evil.svg',
    }).success,
  ).toBe(false);

  expect(
    attachmentSchema.safeParse({
      fileName: 'huge.pdf',
      mimeType: 'application/pdf',
      fileSize: 11 * 1024 * 1024,
      storageKey: 'users/u1/huge.pdf',
    }).success,
  ).toBe(false);
});

it('defaults attachment URL disposition to attachment and allows inline', () => {
  expect(attachmentUrlQuerySchema.parse({})).toEqual({ disposition: 'attachment' });
  expect(attachmentUrlQuerySchema.parse({ disposition: 'inline' })).toEqual({
    disposition: 'inline',
  });
  expect(attachmentUrlQuerySchema.safeParse({ disposition: 'script' }).success).toBe(false);
});
