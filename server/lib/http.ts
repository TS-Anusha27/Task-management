import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { AppError } from './errors.js';

export interface ApiRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
  query: Record<string, string | string[] | undefined>;
  params?: Record<string, string>;
}

export interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (body: unknown) => unknown;
  setHeader: (name: string, value: string) => unknown;
  end: (chunk?: unknown) => unknown;
}

export function getParam(req: ApiRequest, name: string): string {
  const fromParams = req.params?.[name];
  if (typeof fromParams === 'string' && fromParams) return fromParams;
  const fromQuery = req.query?.[name];
  if (typeof fromQuery === 'string') return fromQuery;
  if (Array.isArray(fromQuery) && typeof fromQuery[0] === 'string') {
    return fromQuery[0];
  }
  return '';
}

export function getQueryValue(req: ApiRequest, key: string, fallback = ''): string {
  const val = req.query?.[key];
  if (typeof val === 'string') return val;
  if (Array.isArray(val) && typeof val[0] === 'string') return val[0];
  return fallback;
}

function normalizeBody(body: unknown): unknown {
  if (typeof body === 'string') {
    try {
      return body ? JSON.parse(body) : {};
    } catch {
      throw new AppError('Invalid JSON request body.', 400);
    }
  }
  return body ?? {};
}

export function sendError(res: ApiResponse, err: unknown): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: err.message,
      ...(err.details ? { details: err.details } : {}),
    });
    return;
  }

  if (err instanceof ZodError) {
    const formatted = err.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    res.status(400).json({
      error: formatted[0]?.message || 'Validation failed',
      details: formatted,
    });
    return;
  }

  const errName = err instanceof Error ? err.name : '';
  const errCode = (err as { code?: string } | null)?.code;
  const errMsg = err instanceof Error ? err.message : '';

  if (
    err instanceof Prisma.PrismaClientKnownRequestError ||
    errName === 'PrismaClientKnownRequestError'
  ) {
    console.error('[Prisma Known Error]', errCode, errMsg);
    if (errCode === 'P2002') {
      res.status(409).json({ error: 'An account or record with this value already exists.' });
      return;
    }
    if (errCode === 'P2021' || errCode === 'P2022') {
      res.status(503).json({
        error:
          'Database tables are not initialized. Run prisma migrate deploy against your production DATABASE_URL.',
      });
      return;
    }
    if (
      errCode === 'P1000' ||
      errCode === 'P1001' ||
      errCode === 'P1002' ||
      errCode === 'P1003' ||
      errCode === 'P1011' ||
      errCode === 'P1013' ||
      errCode === 'P1017' ||
      errCode === 'P2024'
    ) {
      res.status(503).json({
        error:
          'Database connection unavailable. Please verify DATABASE_URL and SSL/pooling configuration.',
      });
      return;
    }
  }

  if (
    err instanceof Prisma.PrismaClientInitializationError ||
    errName === 'PrismaClientInitializationError'
  ) {
    console.error('[Prisma Init Error]', errMsg);
    const missingUrl = !process.env.DATABASE_URL && !process.env.SQLITE_DATABASE_URL;
    res.status(503).json({
      error: missingUrl
        ? 'DATABASE_URL is not configured in Vercel environment variables.'
        : 'Unable to connect to the database. Verify DATABASE_URL and Prisma engine configuration.',
    });
    return;
  }

  if (
    err instanceof Prisma.PrismaClientUnknownRequestError ||
    err instanceof Prisma.PrismaClientRustPanicError ||
    errName === 'PrismaClientUnknownRequestError' ||
    errName === 'PrismaClientRustPanicError'
  ) {
    console.error('[Prisma Runtime Error]', errMsg);
    const poolerHint = errMsg.toLowerCase().includes('prepared statement');
    res.status(503).json({
      error: poolerHint
        ? 'Database connection pooler requires ?pgbouncer=true in DATABASE_URL.'
        : 'Database service is temporarily unavailable. Check Vercel Function Logs for details.',
    });
    return;
  }

  console.error('[API Error]', err);
  res.status(500).json({
    error: 'An unexpected server error occurred. Please check server logs.',
  });
}

export async function runHandler(
  req: ApiRequest,
  res: ApiResponse,
  allowedMethods: string[],
  handler: (req: ApiRequest, res: ApiResponse) => Promise<void> | void
): Promise<void> {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');

  const method = (req.method || 'GET').toUpperCase();

  if (method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  if (!allowedMethods.includes(method)) {
    res.setHeader('Allow', allowedMethods.join(', '));
    res.status(405).json({ error: `Method ${method} is not allowed.` });
    return;
  }

  try {
    req.body = normalizeBody(req.body);
    await handler(req, res);
  } catch (err) {
    sendError(res, err);
  }
}
