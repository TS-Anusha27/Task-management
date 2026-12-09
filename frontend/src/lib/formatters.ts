import {
  format,
  formatDistanceToNowStrict,
  isPast,
  isToday,
  isTomorrow,
  isYesterday,
} from 'date-fns';
import type { TaskPriority, TaskStatus } from '../types';

export const STATUS_CONFIG: Record<
  TaskStatus,
  { label: string; dotClass: string; badgeClass: string }
> = {
  TODO: {
    label: 'To Do',
    dotClass: 'bg-slate-400 dark:bg-slate-500',
    badgeClass:
      'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800/80 dark:text-slate-300 dark:border-slate-700',
  },
  IN_PROGRESS: {
    label: 'In Progress',
    dotClass: 'bg-indigo-500',
    badgeClass:
      'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800/70',
  },
  COMPLETED: {
    label: 'Completed',
    dotClass: 'bg-emerald-500',
    badgeClass:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70',
  },
};

export const PRIORITY_CONFIG: Record<
  TaskPriority,
  { label: string; barClass: string; badgeClass: string }
> = {
  HIGH: {
    label: 'High',
    barClass: 'bg-rose-500',
    badgeClass:
      'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/70',
  },
  MEDIUM: {
    label: 'Medium',
    barClass: 'bg-amber-500',
    badgeClass:
      'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/70',
  },
  LOW: {
    label: 'Low',
    barClass: 'bg-sky-500',
    badgeClass:
      'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/70',
  },
};

export function formatDueLabel(isoDate: string, status: TaskStatus): {
  text: string;
  urgent: boolean;
} {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return { text: 'No date', urgent: false };
  }

  const overdue = status !== 'COMPLETED' && isPast(date);

  if (isToday(date)) {
    return { text: `Today, ${format(date, 'h:mm a')}`, urgent: status !== 'COMPLETED' };
  }
  if (isTomorrow(date)) {
    return { text: `Tomorrow, ${format(date, 'h:mm a')}`, urgent: false };
  }
  if (isYesterday(date)) {
    return { text: `Yesterday, ${format(date, 'h:mm a')}`, urgent: overdue };
  }

  const formatted = format(date, 'MMM d, yyyy');
  if (overdue) {
    return { text: `${formatted} (Overdue)`, urgent: true };
  }
  return { text: formatted, urgent: false };
}

export function formatRelative(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  return formatDistanceToNowStrict(date, { addSuffix: true });
}

export function toDatetimeLocalValue(isoDate: string | null | undefined): string {
  if (!isoDate) return '';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

