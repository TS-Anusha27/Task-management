import type { Task } from '@prisma/client';

export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH';
export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'COMPLETED';

export interface SerializedTask {
  id: string;
  userId: string;
  title: string;
  description: string;
  category: string;
  priority: TaskPriority;
  status: TaskStatus;
  startDate: string | null;
  dueDate: string;
  tags: string[];
  position: number;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  isOverdue: boolean;
}

export function parseTags(rawTags: string): string[] {
  try {
    const parsed = JSON.parse(rawTags);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : [];
  } catch {
    return [];
  }
}

export function isTaskOverdue(status: string, dueDate: Date, now = new Date()): boolean {
  if (status === 'COMPLETED') return false;
  return dueDate.getTime() < now.getTime();
}

export function serializeTask(task: Task, now = new Date()): SerializedTask {
  return {
    id: task.id,
    userId: task.userId,
    title: task.title,
    description: task.description,
    category: task.category,
    priority: task.priority as TaskPriority,
    status: task.status as TaskStatus,
    startDate: task.startDate ? task.startDate.toISOString() : null,
    dueDate: task.dueDate.toISOString(),
    tags: parseTags(task.tags),
    position: task.position,
    completedAt: task.completedAt ? task.completedAt.toISOString() : null,
    createdAt: task.createdAt.toISOString(),
    updatedAt: task.updatedAt.toISOString(),
    isOverdue: isTaskOverdue(task.status, task.dueDate, now),
  };
}

