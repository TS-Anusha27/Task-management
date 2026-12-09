import { useEffect, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Calendar, FolderKanban, Plus, Tag, X } from 'lucide-react';
import { toDatetimeLocalValue } from '../../lib/formatters';
import type {
  CreateTaskPayload,
  Task,
  TaskPriority,
  TaskStatus,
} from '../../types';

interface TaskFormModalProps {
  isOpen: boolean;
  initialTask?: Task | null;
  defaultStatus?: TaskStatus;
  defaultDueDate?: Date | null;
  existingCategories: string[];
  onClose: () => void;
  onSubmit: (payload: CreateTaskPayload) => Promise<void>;
}

const SUGGESTED_CATEGORIES = [
  'Product',
  'Engineering',
  'Design',
  'Marketing',
  'Operations',
  'Finance',
  'General',
];

function getPresetDueDate(daysOffset: number, baseDate?: Date | null): string {
  const d = baseDate ? new Date(baseDate) : new Date();
  if (!baseDate) {
    d.setDate(d.getDate() + daysOffset);
  }
  d.setHours(17, 0, 0, 0);
  return toDatetimeLocalValue(d.toISOString());
}

export function TaskFormModal({
  isOpen,
  initialTask,
  defaultStatus = 'TODO',
  defaultDueDate = null,
  existingCategories,
  onClose,
  onSubmit,
}: TaskFormModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('General');
  const [priority, setPriority] = useState<TaskPriority>('MEDIUM');
  const [status, setStatus] = useState<TaskStatus>(defaultStatus);
  const [startDate, setStartDate] = useState('');
  const [dueDate, setDueDate] = useState(() => getPresetDueDate(1));
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isEdit = Boolean(initialTask);

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (initialTask) {
      setTitle(initialTask.title);
      setDescription(initialTask.description);
      setCategory(initialTask.category);
      setPriority(initialTask.priority);
      setStatus(initialTask.status);
      setStartDate(toDatetimeLocalValue(initialTask.startDate));
      setDueDate(toDatetimeLocalValue(initialTask.dueDate));
      setTags(initialTask.tags);
    } else {
      setTitle('');
      setDescription('');
      setCategory('General');
      setPriority('MEDIUM');
      setStatus(defaultStatus);
      setStartDate('');
      setDueDate(defaultDueDate ? getPresetDueDate(0, defaultDueDate) : getPresetDueDate(1));
      setTags([]);
    }
    setTagInput('');
  }, [isOpen, initialTask, defaultStatus, defaultDueDate]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent | globalThis.KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', handleEsc as EventListener);
    return () => window.removeEventListener('keydown', handleEsc as EventListener);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  const categoryChoices = Array.from(
    new Set([...existingCategories, ...SUGGESTED_CATEGORIES])
  ).slice(0, 8);

  const addTag = (raw: string) => {
    const clean = raw.trim().replace(/^#/, '').slice(0, 30);
    if (!clean) return;
    if (tags.includes(clean)) {
      setTagInput('');
      return;
    }
    if (tags.length >= 10) {
      setError('You can add up to 10 tags per task.');
      return;
    }
    setTags([...tags, clean]);
    setTagInput('');
  };

  const handleTagKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addTag(tagInput);
    } else if (e.key === 'Backspace' && !tagInput && tags.length > 0) {
      setTags(tags.slice(0, -1));
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!title.trim()) {
      setError('Task title is required.');
      return;
    }
    if (!dueDate) {
      setError('Please choose a due date.');
      return;
    }

    const dueIso = new Date(dueDate).toISOString();
    const startIso = startDate ? new Date(startDate).toISOString() : null;

    if (startIso && new Date(startIso).getTime() > new Date(dueIso).getTime()) {
      setError('Start date cannot be later than due date.');
      return;
    }

    const pendingTag = tagInput.trim().replace(/^#/, '');
    const finalTags = pendingTag
      ? Array.from(new Set([...tags, pendingTag])).slice(0, 10)
      : tags;

    setIsSubmitting(true);
    try {
      await onSubmit({
        title: title.trim(),
        description: description.trim(),
        category: category.trim() || 'General',
        priority,
        status,
        startDate: startIso,
        dueDate: dueIso,
        tags: finalTags,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save task.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs animate-fade-slide"
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-modal-title"
    >
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200/90 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white/95 px-6 py-4 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95">
          <div>
            <h2
              id="task-modal-title"
              className="text-lg font-bold text-slate-900 dark:text-white"
            >
              {isEdit ? 'Edit Task' : 'Create New Task'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isEdit
                ? 'Update details, schedule, or workflow status.'
                : 'Capture a task with priority, category, and deadline.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-6">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300">
              {error}
            </div>
          )}

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="task-title"
                className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
              >
                Task Title *
              </label>
              <span className="font-mono text-[10px] text-slate-400">
                {title.length}/160
              </span>
            </div>
            <input
              id="task-title"
              type="text"
              required
              maxLength={160}
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Finalize Q4 product roadmap"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm font-medium text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-3 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-800/60 dark:text-white dark:focus:border-indigo-400 dark:focus:bg-slate-800"
            />
          </div>

          <div>
            <label
              htmlFor="task-description"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
            >
              Description
            </label>
            <textarea
              id="task-description"
              rows={3}
              maxLength={4000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add context, acceptance criteria, or notes..."
              className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-3 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-800/60 dark:text-white dark:focus:border-indigo-400 dark:focus:bg-slate-800"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="task-category"
                className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
              >
                <FolderKanban className="h-3.5 w-3.5" />
                Category / Project
              </label>
              <input
                id="task-category"
                type="text"
                maxLength={60}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Product, Engineering, Personal..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-3 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-800/60 dark:text-white dark:focus:border-indigo-400"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {categoryChoices.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition ${
                      category === cat
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Status
              </label>
              <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800/70">
                {(
                  [
                    { value: 'TODO', label: 'To Do' },
                    { value: 'IN_PROGRESS', label: 'In Progress' },
                    { value: 'COMPLETED', label: 'Done' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setStatus(item.value)}
                    className={`rounded-lg px-2 py-1.5 text-xs font-semibold transition ${
                      status === item.value
                        ? 'bg-white text-indigo-600 shadow-xs dark:bg-slate-700 dark:text-indigo-300'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Priority
              </label>
              <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800/70">
                {(
                  [
                    { value: 'LOW', label: 'Low', active: 'text-sky-600 dark:text-sky-300' },
                    { value: 'MEDIUM', label: 'Med', active: 'text-amber-600 dark:text-amber-300' },
                    { value: 'HIGH', label: 'High', active: 'text-rose-600 dark:text-rose-300' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setPriority(item.value)}
                    className={`rounded-lg px-2 py-1.5 text-xs font-semibold transition ${
                      priority === item.value
                        ? `bg-white shadow-xs dark:bg-slate-700 ${item.active}`
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="task-start-date"
                className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
              >
                <Calendar className="h-3.5 w-3.5" />
                Start Date (Opt)
              </label>
              <input
                id="task-start-date"
                type="datetime-local"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2 text-xs font-medium text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800/60 dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="task-due-date"
                className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
              >
                <Calendar className="h-3.5 w-3.5" />
                Due Date *
              </label>
              <input
                id="task-due-date"
                type="datetime-local"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2 text-xs font-medium text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800/60 dark:text-white"
              />
              <div className="mt-1.5 flex flex-wrap gap-1">
                {[
                  { label: 'Today', days: 0 },
                  { label: 'Tomorrow', days: 1 },
                  { label: '+3d', days: 3 },
                  { label: '+1w', days: 7 },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setDueDate(getPresetDueDate(preset.days))}
                    className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 transition hover:bg-indigo-100 hover:text-indigo-700 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-indigo-950/70 dark:hover:text-indigo-300"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label
              htmlFor="task-tags"
              className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
            >
              <Tag className="h-3.5 w-3.5" />
              Tags (press Enter or comma to add)
            </label>
            <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2 focus-within:border-indigo-500 focus-within:bg-white focus-within:ring-3 focus-within:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-800/60 dark:focus-within:bg-slate-800">
              {tags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-100 px-2 py-0.5 text-xs font-medium text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300"
                >
                  #{tag}
                  <button
                    type="button"
                    onClick={() => setTags(tags.filter((t) => t !== tag))}
                    className="rounded hover:text-indigo-900 dark:hover:text-white"
                    aria-label={`Remove ${tag}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
              <input
                id="task-tags"
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={handleTagKeyDown}
                placeholder={tags.length === 0 ? 'e.g., frontend, sprint-4, urgent' : 'Add tag...'}
                className="min-w-[140px] flex-1 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400 dark:text-white"
              />
              {tagInput.trim() && (
                <button
                  type="button"
                  onClick={() => addTag(tagInput)}
                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2 py-1 text-xs font-semibold text-white"
                >
                  <Plus className="h-3 w-3" /> Add
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-sm shadow-indigo-500/25 transition hover:bg-indigo-700 active:scale-[0.98] disabled:opacity-60"
            >
              {isSubmitting ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
