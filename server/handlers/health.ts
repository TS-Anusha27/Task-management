import { env } from '../config/env.js';
import type { ApiRequest, ApiResponse } from '../lib/http.js';
import { prisma } from '../lib/prisma.js';

export async function handleHealth(_req: ApiRequest, res: ApiResponse): Promise<void> {
  const hasDatabaseUrl = Boolean(
    process.env.DATABASE_URL || process.env.SQLITE_DATABASE_URL
  );
  const hasJwtSecret = Boolean(env.jwtSecret);

  let database: 'connected' | 'error' = 'error';
  let schemaReady = false;
  let detail: string | undefined;

  try {
    await prisma.$queryRaw`SELECT 1`;
    database = 'connected';
    await prisma.user.count();
    schemaReady = true;
  } catch (err) {
    detail = err instanceof Error ? err.message.split('\n')[0] : 'Database check failed';
  }

  const healthy = database === 'connected' && schemaReady && hasJwtSecret;

  res.status(healthy ? 200 : 503).json({
    status: healthy ? 'ok' : 'degraded',
    service: 'cadence-api',
    database,
    schemaReady,
    hasDatabaseUrl,
    hasJwtSecret,
    ...(detail ? { detail } : {}),
    timestamp: new Date().toISOString(),
  });
}
