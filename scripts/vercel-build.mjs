import { execSync } from 'node:child_process';

function run(command) {
  console.log(`[vercel-build] Running: ${command}`);
  execSync(command, { stdio: 'inherit' });
}

// 1. Always generate Prisma Client with Vercel Linux binaryTargets
run('npx prisma generate');

// 2. When deployed with a PostgreSQL DATABASE_URL, apply schema migrations & seed demo user if empty
const dbUrl = process.env.DATABASE_URL || '';
if (dbUrl.startsWith('postgres://') || dbUrl.startsWith('postgresql://')) {
  try {
    run('npx prisma migrate deploy');
  } catch (err) {
    console.warn(
      '[vercel-build] prisma migrate deploy failed, attempting prisma db push as fallback...',
      err instanceof Error ? err.message : err
    );
    run('npx prisma db push');
  }

  try {
    run('npx tsx prisma/seed.ts');
  } catch (err) {
    console.warn(
      '[vercel-build] Non-fatal seed warning:',
      err instanceof Error ? err.message : err
    );
  }
} else {
  console.log('[vercel-build] No PostgreSQL DATABASE_URL detected at build time; skipping migrate/seed.');
}

// 3. Type-check frontend and build Vite production bundle
run('npx tsc -b tsconfig.app.json');
run('npx vite build');

