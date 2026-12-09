import dotenv from 'dotenv';

dotenv.config();

export const env = {
  port: Number(process.env.PORT || 4000),
  databaseUrl: process.env.DATABASE_URL || '',
  jwtSecret:
    process.env.JWT_SECRET ||
    (process.env.NODE_ENV === 'production'
      ? ''
      : 'cadence-dev-secret-key-2026-change-in-prod'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
};

