import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { emitTaskEvent } from '../lib/socket.js';
import { requireAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { isTaskOverdue, parseTags, serializeTask } from '../utils/taskSerializer.js';

export const tasksRouter = Router();

tasksRouter.use(requireAuth);

const priorityEnum = z.enum(['LOW', 'MEDIUM', 'HIGH']);
const statusEnum = z.enum(['TODO', 'IN_PROGRESS', 'COMPLETED']);

const optionalDateSchema = z
  .union([z.string().datetime({ offset: true }), z.string().regex(/^\d{4}-\d{2}-\d{2}/), z.null(), z.literal('')])
  .optional()
  .transform((val) => {
    if (val === undefined) return undefined;
    if (!val) return null;
    const parsed = new Date(val);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  });

const dueDateSchema = z
  .string()
  .min(1, 'Due date is required')
  .transform((val, ctx) => {
    const parsed = new Date(val);
    if (Number.isNaN(parsed.getTime())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Invalid due date format',
      });
      return z.NEVER;
    }
    return parsed;
  });

const tagsSchema = z
  .array(z.string().trim().min(1).max(30))
  .max(10, 'Maximum 10 tags allowed')
  .optional()
  .default([])
  .transform((tags) => Array.from(new Set(tags)));

const createTaskSchema = z
  .object({
    title: z.string().trim().min(1, 'Task title is required').max(160),
    description: z.string().trim().max(4000).optional().default(''),
    category: z.string().trim().min(1).max(60).optional().default('General'),
    priority: priorityEnum.optional().default('MEDIUM'),
    status: statusEnum.optional().default('TODO'),
    startDate: optionalDateSchema,
    dueDate: dueDateSchema,
    tags: tagsSchema,
  })
  .refine(
    (data) => {
      if (data.startDate && data.dueDate) {
        return data.startDate.getTime() <= data.dueDate.getTime();
      }
      return true;
    },
    {
      message: 'Start date cannot be after due date',
      path: ['startDate'],
    }
  );

const updateTaskSchema = z
  .object({
    title: z.string().trim().min(1, 'Task title cannot be empty').max(160).optional(),
    description: z.string().trim().max(4000).optional(),
    category: z.string().trim().min(1).max(60).optional(),
    priority: priorityEnum.optional(),
    status: statusEnum.optional(),
    startDate: optionalDateSchema,
    dueDate: dueDateSchema.optional(),
    tags: z
      .array(z.string().trim().min(1).max(30))
      .max(10, 'Maximum 10 tags allowed')
      .transform((tags) => Array.from(new Set(tags)))
      .optional(),
    position: z.number().int().min(0).optional(),
  })
  .refine(
    (data) => {
      if (data.startDate && data.dueDate) {
        return data.startDate.getTime() <= data.dueDate.getTime();
      }
      return true;
    },
    {
      message: 'Start date cannot be after due date',
      path: ['startDate'],
    }
  );

const updateStatusSchema = z.object({
  status: statusEnum,
  position: z.number().int().min(0).optional(),
});

async function getOwnedTaskOrThrow(taskId: string, userId: string) {
  const task = await prisma.task.findUnique({ where: { id: taskId } });
  if (!task) {
    throw new AppError('Task not found.', 404);
  }
  if (task.userId !== userId) {
    throw new AppError('You do not have permission to access this task.', 403);
  }
  return task;
}

const PRIORITY_WEIGHT: Record<string, number> = {
  HIGH: 3,
  MEDIUM: 2,
  LOW: 1,
};

tasksRouter.get('/stats', async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const tasks = await prisma.task.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
    });

    const now = new Date();
    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);
    const endOfToday = new Date(now);
    endOfToday.setHours(23, 59, 59, 999);
    const in48Hours = new Date(now.getTime() + 48 * 60 * 60 * 1000);

    let completed = 0;
    let todo = 0;
    let inProgress = 0;
    let overdue = 0;
    let dueToday = 0;
    let dueSoon = 0;

    const priorityBreakdown = { LOW: 0, MEDIUM: 0, HIGH: 0 };
    const categoryMap = new Map<string, { category: string; total: number; completed: number }>();

    for (const task of tasks) {
      if (task.status === 'COMPLETED') completed += 1;
      else if (task.status === 'IN_PROGRESS') inProgress += 1;
      else todo += 1;

      if (isTaskOverdue(task.status, task.dueDate, now)) {
        overdue += 1;
      }

      if (task.status !== 'COMPLETED') {
        const dueMs = task.dueDate.getTime();
        if (dueMs >= startOfToday.getTime() && dueMs <= endOfToday.getTime()) {
          dueToday += 1;
        }
        if (dueMs >= now.getTime() && dueMs <= in48Hours.getTime()) {
          dueSoon += 1;
        }
      }

      if (task.priority === 'HIGH' || task.priority === 'MEDIUM' || task.priority === 'LOW') {
        priorityBreakdown[task.priority] += 1;
      }

      const existingCategory = categoryMap.get(task.category) || {
        category: task.category,
        total: 0,
        completed: 0,
      };
      existingCategory.total += 1;
      if (task.status === 'COMPLETED') {
        existingCategory.completed += 1;
      }
      categoryMap.set(task.category, existingCategory);
    }

    const total = tasks.length;
    const pending = todo + inProgress;
    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

    // Build last 7 days activity series from actual DB timestamps
    const weeklyActivity: Array<{
      date: string;
      label: string;
      created: number;
      completed: number;
    }> = [];

    for (let offset = 6; offset >= 0; offset -= 1) {
      const day = new Date(startOfToday);
      day.setDate(day.getDate() - offset);
      const nextDay = new Date(day);
      nextDay.setDate(nextDay.getDate() + 1);

      const dayStartMs = day.getTime();
      const dayEndMs = nextDay.getTime();

      let createdCount = 0;
      let completedCount = 0;

      for (const task of tasks) {
        const createdMs = task.createdAt.getTime();
        if (createdMs >= dayStartMs && createdMs < dayEndMs) {
          createdCount += 1;
        }
        if (task.completedAt) {
          const completedMs = task.completedAt.getTime();
          if (completedMs >= dayStartMs && completedMs < dayEndMs) {
            completedCount += 1;
          }
        }
      }

      weeklyActivity.push({
        date: day.toISOString().slice(0, 10),
        label: day.toLocaleDateString('en-US', { weekday: 'short' }),
        created: createdCount,
        completed: completedCount,
      });
    }

    const recentTasks = tasks.slice(0, 5).map((t) => serializeTask(t, now));

    const upcomingDeadlines = tasks
      .filter((t) => t.status !== 'COMPLETED' && t.dueDate.getTime() >= now.getTime())
      .sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime())
      .slice(0, 6)
      .map((t) => serializeTask(t, now));

    const overdueTasks = tasks
      .filter((t) => isTaskOverdue(t.status, t.dueDate, now))
      .sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime())
      .slice(0, 6)
      .map((t) => serializeTask(t, now));

    res.json({
      stats: {
        total,
        completed,
        pending,
        todo,
        inProgress,
        overdue,
        dueToday,
        dueSoon,
        completionRate,
        priorityBreakdown,
        categoryBreakdown: Array.from(categoryMap.values()).sort((a, b) => b.total - a.total),
        weeklyActivity,
        recentTasks,
        upcomingDeadlines,
        overdueTasks,
      },
    });
  } catch (err) {
    next(err);
  }
});

tasksRouter.get('/', async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const {
      search = '',
      status = '',
      priority = '',
      category = '',
      overdue = '',
      sortBy = 'dueDate',
      sortOrder = 'asc',
    } = req.query as Record<string, string>;

    const where: {
      userId: string;
      status?: string;
      priority?: string;
      category?: string;
    } = { userId };

    if (status && ['TODO', 'IN_PROGRESS', 'COMPLETED'].includes(status)) {
      where.status = status;
    }
    if (priority && ['LOW', 'MEDIUM', 'HIGH'].includes(priority)) {
      where.priority = priority;
    }
    if (category && category !== 'ALL') {
      where.category = category;
    }

    const allUserTasks = await prisma.task.findMany({
      where: { userId },
      select: { category: true },
    });
    const categories = Array.from(new Set(allUserTasks.map((t) => t.category))).sort();

    let tasks = await prisma.task.findMany({
      where,
      orderBy: [{ position: 'asc' }, { dueDate: 'asc' }],
    });

    const now = new Date();

    if (overdue === 'true') {
      tasks = tasks.filter((t) => isTaskOverdue(t.status, t.dueDate, now));
    }

    const needle = search.trim().toLowerCase();
    if (needle) {
      tasks = tasks.filter((task) => {
        const tags = parseTags(task.tags);
        return (
          task.title.toLowerCase().includes(needle) ||
          task.description.toLowerCase().includes(needle) ||
          task.category.toLowerCase().includes(needle) ||
          tags.some((tag) => tag.toLowerCase().includes(needle))
        );
      });
    }

    const dir = sortOrder === 'desc' ? -1 : 1;
    tasks.sort((a, b) => {
      if (sortBy === 'createdAt') {
        return (a.createdAt.getTime() - b.createdAt.getTime()) * dir;
      }
      if (sortBy === 'priority') {
        return ((PRIORITY_WEIGHT[a.priority] || 0) - (PRIORITY_WEIGHT[b.priority] || 0)) * dir;
      }
      if (sortBy === 'position') {
        return (a.position - b.position) * dir;
      }
      return (a.dueDate.getTime() - b.dueDate.getTime()) * dir;
    });

    res.json({
      tasks: tasks.map((t) => serializeTask(t, now)),
      categories,
    });
  } catch (err) {
    next(err);
  }
});

tasksRouter.get('/:id', async (req, res, next) => {
  try {
    const task = await getOwnedTaskOrThrow(req.params.id, req.user!.id);
    res.json({ task: serializeTask(task) });
  } catch (err) {
    next(err);
  }
});

tasksRouter.post('/', async (req, res, next) => {
  try {
    const data = createTaskSchema.parse(req.body);
    const userId = req.user!.id;

    const maxPos = await prisma.task.aggregate({
      where: { userId, status: data.status },
      _max: { position: true },
    });

    const created = await prisma.task.create({
      data: {
        userId,
        title: data.title,
        description: data.description,
        category: data.category,
        priority: data.priority,
        status: data.status,
        startDate: data.startDate ?? null,
        dueDate: data.dueDate,
        tags: JSON.stringify(data.tags),
        position: (maxPos._max.position ?? -1) + 1,
        completedAt: data.status === 'COMPLETED' ? new Date() : null,
      },
    });

    const serialized = serializeTask(created);
    emitTaskEvent(userId, 'task:created', serialized);

    res.status(201).json({ task: serialized });
  } catch (err) {
    next(err);
  }
});

async function handleTaskUpdate(req: any, res: any, next: any) {
  try {
    const existing = await getOwnedTaskOrThrow(req.params.id, req.user!.id);
    const data = updateTaskSchema.parse(req.body);

    const effectiveStart =
      data.startDate !== undefined ? data.startDate : existing.startDate;
    const effectiveDue = data.dueDate !== undefined ? data.dueDate : existing.dueDate;

    if (effectiveStart && effectiveDue && effectiveStart.getTime() > effectiveDue.getTime()) {
      throw new AppError('Start date cannot be after due date', 400);
    }

    let completedAt = existing.completedAt;
    if (data.status && data.status !== existing.status) {
      completedAt = data.status === 'COMPLETED' ? new Date() : null;
    }

    const updated = await prisma.task.update({
      where: { id: existing.id },
      data: {
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.category !== undefined ? { category: data.category } : {}),
        ...(data.priority !== undefined ? { priority: data.priority } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.startDate !== undefined ? { startDate: data.startDate } : {}),
        ...(data.dueDate !== undefined ? { dueDate: data.dueDate } : {}),
        ...(data.tags !== undefined ? { tags: JSON.stringify(data.tags) } : {}),
        ...(data.position !== undefined ? { position: data.position } : {}),
        completedAt,
      },
    });

    const serialized = serializeTask(updated);
    emitTaskEvent(req.user!.id, 'task:updated', serialized);

    res.json({ task: serialized });
  } catch (err) {
    next(err);
  }
}

tasksRouter.put('/:id', handleTaskUpdate);
tasksRouter.patch('/:id', handleTaskUpdate);

tasksRouter.patch('/:id/status', async (req, res, next) => {
  try {
    const existing = await getOwnedTaskOrThrow(req.params.id, req.user!.id);
    const data = updateStatusSchema.parse(req.body);

    let nextPosition = data.position;
    if (nextPosition === undefined && data.status !== existing.status) {
      const maxPos = await prisma.task.aggregate({
        where: { userId: req.user!.id, status: data.status },
        _max: { position: true },
      });
      nextPosition = (maxPos._max.position ?? -1) + 1;
    }

    const completedAt =
      data.status === 'COMPLETED'
        ? existing.completedAt || new Date()
        : null;

    const updated = await prisma.task.update({
      where: { id: existing.id },
      data: {
        status: data.status,
        ...(nextPosition !== undefined ? { position: nextPosition } : {}),
        completedAt,
      },
    });

    const serialized = serializeTask(updated);
    emitTaskEvent(req.user!.id, 'task:status_changed', serialized);

    res.json({ task: serialized });
  } catch (err) {
    next(err);
  }
});

tasksRouter.delete('/:id', async (req, res, next) => {
  try {
    const existing = await getOwnedTaskOrThrow(req.params.id, req.user!.id);
    await prisma.task.delete({ where: { id: existing.id } });

    emitTaskEvent(req.user!.id, 'task:deleted', { id: existing.id });

    res.json({ message: 'Task deleted successfully.', id: existing.id });
  } catch (err) {
    next(err);
  }
});

