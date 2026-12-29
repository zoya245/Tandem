import { randomUUID } from 'node:crypto';
import {
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
  type S3ClientConfig,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/errors.js';
import { attachmentSelect } from '../utils/selects.js';
import { INLINE_IMAGE_MIME_TYPES } from '../validators/messages.js';
import { requireMember } from './conversation.service.js';

function createS3Client(endpoint?: string): S3Client {
  const config: S3ClientConfig = {
    region: env.AWS_REGION,
    forcePathStyle: env.S3_FORCE_PATH_STYLE,
  };
  if (endpoint) config.endpoint = endpoint;
  return new S3Client(config);
}

// Server-side calls (HeadObject) use the internal endpoint (e.g. http://minio:9000 in Docker),
// while presigned URLs returned to browsers use the public endpoint (e.g. http://localhost:9000).
// In AWS production both remain unset and use the standard regional S3 endpoint.
const internalS3 = createS3Client(env.S3_ENDPOINT);
const presignS3 =
  env.S3_PUBLIC_ENDPOINT && env.S3_PUBLIC_ENDPOINT !== env.S3_ENDPOINT
    ? createS3Client(env.S3_PUBLIC_ENDPOINT)
    : internalS3;

function bucket(): string {
  if (!env.ATTACHMENTS_BUCKET)
    throw new AppError(503, 'ATTACHMENTS_DISABLED', 'Attachments are not configured');
  return env.ATTACHMENTS_BUCKET;
}

export async function createUploadUrl(
  userId: string,
  fileName: string,
  mimeType: string,
  fileSize: number,
) {
  const cleaned = fileName
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/^\.+/, '')
    .slice(-160);
  const safeName = cleaned || 'attachment';
  const storageKey = `users/${userId}/${randomUUID()}-${safeName}`;
  const uploadUrl = await getSignedUrl(
    presignS3,
    new PutObjectCommand({
      Bucket: bucket(),
      Key: storageKey,
      ContentType: mimeType,
      ContentLength: fileSize,
    }),
    { expiresIn: 300 },
  );
  return { uploadUrl, storageKey, expiresIn: 300 };
}

export async function createDownloadUrl(
  attachmentId: string,
  userId: string,
  disposition: 'attachment' | 'inline' = 'attachment',
) {
  const attachment = await prisma.attachment.findUnique({
    where: { id: attachmentId },
    include: { message: { select: { conversationId: true, deletedAt: true } } },
  });
  if (!attachment || attachment.message.deletedAt)
    throw new AppError(404, 'ATTACHMENT_NOT_FOUND', 'Attachment not found');
  await requireMember(attachment.message.conversationId, userId);

  // Only allow inline rendering for safe raster image formats to prevent XSS.
  const safeDisposition =
    disposition === 'inline' && INLINE_IMAGE_MIME_TYPES.has(attachment.mimeType)
      ? 'inline'
      : 'attachment';

  const downloadUrl = await getSignedUrl(
    presignS3,
    new GetObjectCommand({
      Bucket: bucket(),
      Key: attachment.storageKey,
      ResponseContentDisposition: `${safeDisposition}; filename*=UTF-8''${encodeURIComponent(attachment.fileName)}`,
      ResponseContentType: attachment.mimeType,
    }),
    { expiresIn: 300 },
  );
  return { downloadUrl, expiresIn: 300 };
}

export async function listConversationAttachments(conversationId: string, userId: string) {
  await requireMember(conversationId, userId);
  const rows = await prisma.attachment.findMany({
    where: {
      message: {
        conversationId,
        deletedAt: null,
      },
    },
    select: {
      ...attachmentSelect,
      messageId: true,
    },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });
  return { attachments: rows };
}

export async function validateUploads(
  userId: string,
  attachments: Array<{ storageKey: string; mimeType: string; fileSize: number }>,
): Promise<void> {
  for (const attachment of attachments) {
    if (!attachment.storageKey.startsWith(`users/${userId}/`))
      throw new AppError(403, 'INVALID_UPLOAD_OWNER', 'This upload does not belong to you');
    let metadata;
    try {
      metadata = await internalS3.send(
        new HeadObjectCommand({ Bucket: bucket(), Key: attachment.storageKey }),
      );
    } catch (error) {
      if (error instanceof AppError) throw error;
      const errName = error && typeof error === 'object' && 'name' in error ? String(error.name) : '';
      if (errName === 'NotFound' || errName === 'NoSuchKey') {
        throw new AppError(400, 'UPLOAD_MISSING', 'Uploaded file could not be found in storage');
      }
      throw new AppError(502, 'STORAGE_ERROR', 'Could not verify uploaded file');
    }
    if (
      metadata.ContentLength !== attachment.fileSize ||
      metadata.ContentType !== attachment.mimeType
    )
      throw new AppError(
        400,
        'UPLOAD_MISMATCH',
        'Uploaded object does not match its declared size or type',
      );
  }
}
