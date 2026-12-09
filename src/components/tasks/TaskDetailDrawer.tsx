import { useEffect } from 'react';
import { format } from 'date-fns';
import {
  Calendar,
  Clock,
  Edit3,
  FolderKanban,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { formatDueLabel, formatRelative } from '../../lib/formatters';
import type { Task, TaskStatus } from '../../types';
import { CategoryBadge, OverdueBadge, PriorityBadge, StatusBadge } from '../ui/Badges';

interface TaskDetailDrawerProps {
  task: Task | null;
  onClose: () => void;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
  onStatusChange: (taskId: string, status: TaskStatus) => Promise<void>;
}

export function TaskDetailDrawer({
  task,
  onClose,
  onEdit,
  onDelete,
  onStatusChange,
}: TaskDetailDrawerProps) {
  useEffect(() => {
    if (!task) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [task, onClose]);

  if (!task) return null;

  const due = formatDueLabel(task.dueDate, task.status);

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-slate-950/45 backdrop-blur-[2px]">
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <aside
        className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900 animate-fade-slide"
        aria-label="Task Details"
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <StatusBadge status={task.status} />
            <PriorityBadge priority={task.priority} />
            {task.isOverdue && <OverdueBadge />}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onEdit(task)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Edit3 className="h-3.5 w-3.5" />
              Edit
            </button>
            <button
              type="button"
              onClick={() => onDelete(task)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-400 dark:hover:bg-rose-950/50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
              aria-label="Close details"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto p-6">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
              Task #{task.id.slice(-6)}
            </p>
            <h2
              className={`mt-1 text-xl font-bold tracking-tight ${
                task.status === 'COMPLETED'
                  ? 'text-slate-400 line-through dark:text-slate-500'
                  : 'text-slate-900 dark:text-white'
              }`}
            >
              {task.title}
            </h2>
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Move Status
            </p>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { value: 'TODO', label: 'To Do' },
                  { value: 'IN_PROGRESS', label: 'In Progress' },
                  { value: 'COMPLETED', label: 'Completed' },
                ] as const
              ).map((item) => {
                const active = task.status === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => onStatusChange(task.id, item.value)}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                      active
                        ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-500/70 dark:bg-indigo-950/60 dark:text-indigo-300'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
            <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Description
            </p>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {task.description || 'No description provided for this task.'}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-100 p-3.5 dark:border-slate-800">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                <FolderKanban className="h-3.5 w-3.5" />
                Category
              </div>
              <div className="mt-1.5">
                <CategoryBadge category={task.category} />
              </div>
            </div>

            <div className="rounded-xl border border-slate-100 p-3.5 dark:border-slate-800">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                <Clock className="h-3.5 w-3.5" />
                Due Date
              </div>
              <p
                className={`mt-1.5 text-sm font-semibold ${
                  due.urgent ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-white'
                }`}
              >
                {due.text}
              </p>
            </div>

            {task.startDate && (
              <div className="rounded-xl border border-slate-100 p-3.5 dark:border-slate-800">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <Calendar className="h-3.5 w-3.5" />
                  Start Date
                </div>
                <p className="mt-1.5 text-sm font-medium text-slate-900 dark:text-white">
                  {format(new Date(task.startDate), 'MMM d, yyyy h:mm a')}
                </p>
              </div>
            )}

            <div className="rounded-xl border border-slate-100 p-3.5 dark:border-slate-800">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                <Tag className="h-3.5 w-3.5" />
                Tags
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {task.tags.length > 0 ? (
                  task.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                    >
                      #{tag}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-slate-400">No tags</span>
                )}
              </div>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4 text-xs text-slate-400 dark:border-slate-800">
            <p>Created {formatRelative(task.createdAt)}</p>
            <p className="mt-0.5">Last updated {formatRelative(task.updatedAt)}</p>
            {task.completedAt && (
              <p className="mt-0.5 text-emerald-600 dark:text-emerald-400">
                Completed {formatRelative(task.completedAt)}
              </p>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}

