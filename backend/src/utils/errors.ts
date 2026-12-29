import type { NextFunction, Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { logger } from '../config/logger.js';

export class AppError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public fieldErrors?: Record<string, string[]>,
  ) {
    super(message);
  }
}

export function notFound(_req: Request, _res: Response, next: NextFunction): void {
  next(new AppError(404, 'NOT_FOUND', 'Route not found'));
}

function isBodyParserError(error: unknown, type: string): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'type' in error &&
    (error as { type?: unknown }).type === type
  );
}

function conflictDetails(error: Prisma.PrismaClientKnownRequestError): {
  message: string;
  fieldErrors?: Record<string, string[]>;
} {
  const target = (error.meta as { target?: string | string[] } | undefined)?.target;
  const fields = Array.isArray(target) ? target.join(' ') : String(target ?? '');
  if (fields.includes('username')) {
    return {
      message: 'This username is already taken',
      fieldErrors: { username: ['This username is already taken'] },
    };
  }
  if (fields.includes('email')) {
    return {
      message: 'An account with this email already exists',
      fieldErrors: { email: ['An account with this email already exists'] },
    };
  }
  return { message: 'A record with these details already exists' };
}

export function errorHandler(
  error: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (error instanceof ZodError) {
    const flattened = error.flatten();
    const fieldErrors: Record<string, string[]> = {};
    const entries = Object.entries(flattened.fieldErrors) as Array<[string, string[] | undefined]>;
    for (const [key, messages] of entries) {
      if (messages && messages.length > 0) fieldErrors[key] = messages;
    }
    const firstFieldMessage = Object.values(fieldErrors)[0]?.[0];
    const message = firstFieldMessage ?? flattened.formErrors[0] ?? 'Please check your input';
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message,
        fieldErrors,
        formErrors: flattened.formErrors,
        details: flattened,
      },
    });
    return;
  }
  if (isBodyParserError(error, 'entity.parse.failed')) {
    res.status(400).json({
      error: { code: 'INVALID_JSON', message: 'Request body must be valid JSON' },
    });
    return;
  }
  if (isBodyParserError(error, 'entity.too.large')) {
    res.status(413).json({
      error: { code: 'PAYLOAD_TOO_LARGE', message: 'The uploaded file is too large' },
    });
    return;
  }
  if (error instanceof AppError) {
    res.status(error.status).json({
      error: {
        code: error.code,
        message: error.message,
        ...(error.fieldErrors ? { fieldErrors: error.fieldErrors } : {}),
      },
    });
    return;
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    const { message, fieldErrors } = conflictDetails(error);
    res.status(409).json({
      error: {
        code: 'CONFLICT',
        message,
        ...(fieldErrors ? { fieldErrors } : {}),
      },
    });
    return;
  }
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    ['P2025', 'P2003'].includes(error.code)
  ) {
    res.status(404).json({
      error: { code: 'RECORD_NOT_FOUND', message: 'The referenced record is unavailable' },
    });
    return;
  }
  logger.error({ err: error, requestId: req.requestId }, 'Unhandled request error');
  res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' } });
}
