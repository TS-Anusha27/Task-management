import { PrismaClient } from '@prisma/client';

declare global {
  // eslint-disable-next-line no-var
  var __prisma: PrismaClient | undefined;
}

function getNormalizedDatabaseUrl(): string | undefined {
  const raw = process.env.DATABASE_URL;
  if (!raw) return undefined;

  if (
    (raw.includes('pooler.supabase.com:6543') || raw.includes('-pooler.')) &&
    !raw.includes('pgbouncer=true')
  ) {
    const separator = raw.includes('?') ? '&' : '?';
    return `${raw}${separator}pgbouncer=true`;
  }

  return raw;
}

const normalizedUrl = getNormalizedDatabaseUrl();

export const prisma =
  global.__prisma ||
  new PrismaClient({
    ...(normalizedUrl ? { datasources: { db: { url: normalizedUrl } } } : {}),
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  global.__prisma = prisma;
}
