import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { authenticateRequest, signToken } from '../lib/auth.js';
import { ensureDemoUserSeeded } from '../lib/demoSeed.js';
import { AppError } from '../lib/errors.js';
import type { ApiRequest, ApiResponse } from '../lib/http.js';
import { prisma } from '../lib/prisma.js';

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Please enter a valid email address').toLowerCase(),
  password: z
    .string()
    .min(6, 'Password must be at least 6 characters')
    .max(100, 'Password is too long'),
});

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80).optional(),
    currentPassword: z.string().optional(),
    newPassword: z
      .string()
      .min(6, 'New password must be at least 6 characters')
      .max(100)
      .optional(),
  })
  .refine(
    (data) => {
      if (data.newPassword && !data.currentPassword) return false;
      return true;
    },
    {
      message: 'Current password is required to set a new password',
      path: ['currentPassword'],
    }
  );

export async function handleRegister(req: ApiRequest, res: ApiResponse): Promise<void> {
  const data = registerSchema.parse(req.body);

  const existing = await prisma.user.findUnique({
    where: { email: data.email },
    select: { id: true },
  });

  if (existing) {
    throw new AppError('An account with this email already exists.', 409);
  }

  const passwordHash = await bcrypt.hash(data.password, 10);

  const user = await prisma.user.create({
    data: {
      name: data.name,
      email: data.email,
      passwordHash,
    },
    select: {
      id: true,
      name: true,
      email: true,
      createdAt: true,
    },
  });

  const token = signToken(user);

  res.status(201).json({
    token,
    user,
  });
}

export async function handleLogin(req: ApiRequest, res: ApiResponse): Promise<void> {
  const data = loginSchema.parse(req.body);

  const user = await prisma.user.findUnique({
    where: { email: data.email },
  });

  if (!user) {
    throw new AppError('Invalid email or password.', 401);
  }

  const passwordMatches = await bcrypt.compare(data.password, user.passwordHash);
  if (!passwordMatches) {
    throw new AppError('Invalid email or password.', 401);
  }

  const safeUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
  };

  const token = signToken(safeUser);

  res.status(200).json({
    token,
    user: safeUser,
  });
}

export async function handleProfile(req: ApiRequest, res: ApiResponse): Promise<void> {
  const authUser = await authenticateRequest(req.headers);
  const method = (req.method || 'GET').toUpperCase();

  if (method === 'GET') {
    const user = await prisma.user.findUnique({
      where: { id: authUser.id },
      select: {
        id: true,
        name: true,
        email: true,
        createdAt: true,
        updatedAt: true,
        _count: {
          select: { tasks: true },
        },
      },
    });

    if (!user) {
      throw new AppError('User not found.', 404);
    }

    res.status(200).json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
        taskCount: user._count.tasks,
      },
    });
    return;
  }

  if (method === 'PATCH') {
    const data = updateProfileSchema.parse(req.body);
    const existingUser = await prisma.user.findUnique({
      where: { id: authUser.id },
    });

    if (!existingUser) {
      throw new AppError('User not found.', 404);
    }

    const updateData: { name?: string; passwordHash?: string } = {};

    if (data.name) {
      updateData.name = data.name;
    }

    if (data.newPassword && data.currentPassword) {
      const valid = await bcrypt.compare(data.currentPassword, existingUser.passwordHash);
      if (!valid) {
        throw new AppError('Current password is incorrect.', 400);
      }
      updateData.passwordHash = await bcrypt.hash(data.newPassword, 10);
    }

    const updated = await prisma.user.update({
      where: { id: existingUser.id },
      data: updateData,
      select: {
        id: true,
        name: true,
        email: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    res.status(200).json({ user: updated });
    return;
  }
}

export async function handleDemoSeed(_req: ApiRequest, res: ApiResponse): Promise<void> {
  const result = await ensureDemoUserSeeded();
  res.status(200).json({ ok: true, ...result });
}


