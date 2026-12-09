import { AlertCircle, ArrowDown, ArrowUp, CheckCircle2, Circle, Clock, Minus } from 'lucide-react';
import { PRIORITY_CONFIG, STATUS_CONFIG } from '../../lib/formatters';
import type { TaskPriority, TaskStatus } from '../../types';

export function PriorityBadge({ priority }: { priority: TaskPriority }) {
  const cfg = PRIORITY_CONFIG[priority];
  const Icon =
    priority === 'HIGH' ? ArrowUp : priority === 'MEDIUM' ? Minus : ArrowDown;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold tracking-tight ${cfg.badgeClass}`}
    >
      <Icon className="h-3 w-3" strokeWidth={2.5} />
      {cfg.label}
    </span>
  );
}

export function StatusBadge({ status }: { status: TaskStatus }) {
  const cfg = STATUS_CONFIG[status];
  const Icon =
    status === 'COMPLETED'
      ? CheckCircle2
      : status === 'IN_PROGRESS'
      ? Clock
      : Circle;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${cfg.badgeClass}`}
    >
      <Icon className="h-3 w-3" />
      {cfg.label}
    </span>
  );
}

export function OverdueBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700 dark:border-rose-800/70 dark:bg-rose-950/60 dark:text-rose-300">
      <AlertCircle className="h-3 w-3" />
      Overdue
    </span>
  );
}

export function CategoryBadge({ category }: { category: string }) {
  return (
    <span className="inline-flex items-center rounded-md border border-indigo-200/70 bg-indigo-50/70 px-2 py-0.5 text-[11px] font-medium text-indigo-700 dark:border-indigo-500/20 dark:bg-indigo-500/10 dark:text-indigo-300">
      {category}
    </span>
  );
}

