import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { prisma } from './prisma.js';
import { AppError } from './errors.js';

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
}

interface TokenPayload {
  sub: string;
  email: string;
  name: string;
}

function getJwtSecret(): string {
  if (!env.jwtSecret) {
    throw new AppError('Server JWT_SECRET is not configured.', 500);
  }
  return env.jwtSecret;
}

export function signToken(user: { id: string; email: string; name: string }): string {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      name: user.name,
    },
    getJwtSecret(),
    { expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'] }
  );
}

export async function authenticateRequest(
  headers: Record<string, string | string[] | undefined>
): Promise<AuthenticatedUser> {
  const rawAuth = headers.authorization ?? headers.Authorization;
  const authHeader = Array.isArray(rawAuth) ? rawAuth[0] : rawAuth;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new AppError('Authentication required. Please sign in.', 401);
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new AppError('Authentication token is missing.', 401);
  }

  let decoded: TokenPayload;
  try {
    decoded = jwt.verify(token, getJwtSecret()) as TokenPayload;
  } catch {
    throw new AppError('Session expired or invalid. Please sign in again.', 401);
  }

  const user = await prisma.user.findUnique({
    where: { id: decoded.sub },
    select: { id: true, email: true, name: true },
  });

  if (!user) {
    throw new AppError('User account no longer exists.', 401);
  }

  return user;
}

