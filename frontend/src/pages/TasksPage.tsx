import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowDownUp,
  Check,
  CheckSquare,
  Edit3,
  LayoutGrid,
  List,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { useTasks } from '../context/TasksContext';
import { useTaskUi } from '../context/TaskUiContext';
import { formatDueLabel, PRIORITY_CONFIG } from '../lib/formatters';
import type { Task, TaskPriority, TaskStatus } from '../types';
import {
  CategoryBadge,
  OverdueBadge,
  PriorityBadge,
} from '../components/ui/Badges';
import { EmptyState } from '../components/ui/EmptyState';
import { TaskListSkeleton } from '../components/ui/Skeleton';

const PRIORITY_WEIGHT: Record<TaskPriority, number> = {
  HIGH: 3,
  MEDIUM: 2,
  LOW: 1,
};

type QuickTab = 'ALL' | TaskStatus | 'OVERDUE';

export function TasksPage() {
  const {
    tasks,
    categories,
    isLoadingTasks,
    updateTaskStatus,
    recentlyCompletedId,
  } = useTasks();
  const { openCreateModal, openEditModal, openDetailDrawer, requestDeleteTask } =
    useTaskUi();

  const [searchParams, setSearchParams] = useSearchParams();

  const [viewMode, setViewMode] = useState<'list' | 'card'>('list');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | TaskStatus>(
    () => (searchParams.get('status') as TaskStatus) || ''
  );
  const [priorityFilter, setPriorityFilter] = useState<'' | TaskPriority>('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [overdueOnly, setOverdueOnly] = useState(
    () => searchParams.get('overdue') === 'true'
  );
  const [sortBy, setSortBy] = useState<'dueDate' | 'createdAt' | 'priority'>('dueDate');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  useEffect(() => {
    const paramStatus = searchParams.get('status');
    const paramOverdue = searchParams.get('overdue');
    if (paramStatus && ['TODO', 'IN_PROGRESS', 'COMPLETED'].includes(paramStatus)) {
      setStatusFilter(paramStatus as TaskStatus);
      setOverdueOnly(false);
    } else if (paramOverdue === 'true') {
      setOverdueOnly(true);
      setStatusFilter('');
    }
  }, [searchParams]);

  const counts = useMemo(() => {
    let todo = 0;
    let inProgress = 0;
    let completed = 0;
    let overdue = 0;
    for (const t of tasks) {
      if (t.status === 'TODO') todo += 1;
      else if (t.status === 'IN_PROGRESS') inProgress += 1;
      else if (t.status === 'COMPLETED') completed += 1;
      if (t.isOverdue) overdue += 1;
    }
    return { all: tasks.length, todo, inProgress, completed, overdue };
  }, [tasks]);

  const activeTab: QuickTab = overdueOnly
    ? 'OVERDUE'
    : statusFilter
    ? statusFilter
    : 'ALL';

  const selectTab = (tab: QuickTab) => {
    if (tab === 'ALL') {
      setStatusFilter('');
      setOverdueOnly(false);
      setSearchParams({});
    } else if (tab === 'OVERDUE') {
      setStatusFilter('');
      setOverdueOnly(true);
      setSearchParams({ overdue: 'true' });
    } else {
      setStatusFilter(tab);
      setOverdueOnly(false);
      setSearchParams({ status: tab });
    }
  };

  const filteredTasks = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const list = tasks.filter((task) => {
      if (statusFilter && task.status !== statusFilter) return false;
      if (priorityFilter && task.priority !== priorityFilter) return false;
      if (categoryFilter !== 'ALL' && task.category !== categoryFilter) return false;
      if (overdueOnly && !task.isOverdue) return false;
      if (needle) {
        const matches =
          task.title.toLowerCase().includes(needle) ||
          task.description.toLowerCase().includes(needle) ||
          task.category.toLowerCase().includes(needle) ||
          task.tags.some((t) => t.toLowerCase().includes(needle));
        if (!matches) return false;
      }
      return true;
    });

    const dir = sortOrder === 'desc' ? -1 : 1;
    return [...list].sort((a, b) => {
      if (sortBy === 'createdAt') {
        return (
          (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()) * dir
        );
      }
      if (sortBy === 'priority') {
        return (PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority]) * dir;
      }
      return (new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()) * dir;
    });
  }, [
    tasks,
    search,
    statusFilter,
    priorityFilter,
    categoryFilter,
    overdueOnly,
    sortBy,
    sortOrder,
  ]);

  const hasActiveFilters =
    Boolean(search) ||
    Boolean(statusFilter) ||
    Boolean(priorityFilter) ||
    categoryFilter !== 'ALL' ||
    overdueOnly;

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('');
    setPriorityFilter('');
    setCategoryFilter('ALL');
    setOverdueOnly(false);
    setSearchParams({});
  };

  const toggleCompleted = (task: Task) => {
    const nextStatus: TaskStatus =
      task.status === 'COMPLETED' ? 'TODO' : 'COMPLETED';
    updateTaskStatus(task.id, nextStatus);
  };

  const tabs: Array<{ id: QuickTab; label: string; count: number; danger?: boolean }> = [
    { id: 'ALL', label: 'All', count: counts.all },
    { id: 'TODO', label: 'To Do', count: counts.todo },
    { id: 'IN_PROGRESS', label: 'In Progress', count: counts.inProgress },
    { id: 'COMPLETED', label: 'Completed', count: counts.completed },
    { id: 'OVERDUE', label: 'Overdue', count: counts.overdue, danger: counts.overdue > 0 },
  ];

  return (
    <div className="space-y-5 animate-fade-slide">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            All Tasks
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Showing {filteredTasks.length} of {tasks.length} tasks
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === 'list'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              List
            </button>
            <button
              type="button"
              onClick={() => setViewMode('card')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === 'card'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Cards
            </button>
          </div>

          <button
            type="button"
            onClick={() => openCreateModal()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-indigo-500/20 transition hover:bg-indigo-700 active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" />
            New Task
          </button>
        </div>
      </div>

      {/* Quick Status Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => selectTab(tab.id)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition ${
                active
                  ? tab.danger
                    ? 'border-rose-500 bg-rose-600 text-white shadow-xs'
                    : 'border-indigo-500 bg-indigo-600 text-white shadow-xs'
                  : 'border-slate-200/80 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                  active
                    ? 'bg-white/20 text-white'
                    : tab.danger
                    ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                    : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Filters & Sorting Toolbar */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
          <div className="relative sm:col-span-2 lg:col-span-4">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, description, or #tag..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pr-3 pl-9 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800/60 dark:text-white"
            />
          </div>

          <div className="lg:col-span-2">
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as '' | TaskStatus);
                setOverdueOnly(false);
              }}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm font-medium text-slate-700 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200"
            >
              <option value="">All Statuses</option>
              <option value="TODO">To Do</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="COMPLETED">Completed</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <select
              aria-label="Filter by priority"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as '' | TaskPriority)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm font-medium text-slate-700 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200"
            >
              <option value="">All Priorities</option>
              <option value="HIGH">High Priority</option>
              <option value="MEDIUM">Medium Priority</option>
              <option value="LOW">Low Priority</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm font-medium text-slate-700 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200"
            >
              <option value="ALL">All Categories</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5 lg:col-span-2">
            <select
              aria-label="Sort tasks by"
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as 'dueDate' | 'createdAt' | 'priority')
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm font-medium text-slate-700 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200"
            >
              <option value="dueDate">Due Date</option>
              <option value="createdAt">Created</option>
              <option value="priority">Priority</option>
            </select>
            <button
              type="button"
              onClick={() => setSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'))}
              title={`Sort ${sortOrder === 'asc' ? 'descending' : 'ascending'}`}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-2 text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300"
              aria-label="Toggle sort order"
            >
              <ArrowDownUp className="h-4 w-4" />
            </button>
          </div>
        </div>

        {hasActiveFilters && (
          <div className="mt-3 flex justify-end border-t border-slate-100 pt-2.5 dark:border-slate-800">
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
            >
              <RotateCcw className="h-3 w-3" />
              Reset filters
            </button>
          </div>
        )}
      </div>

      {/* Task Content */}
      {isLoadingTasks && tasks.length === 0 ? (
        <TaskListSkeleton />
      ) : filteredTasks.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title={hasActiveFilters ? 'No matching tasks' : 'Your task list is empty'}
          description={
            hasActiveFilters
              ? 'Try clearing or adjusting your search and filter criteria.'
              : 'Create your first task to organize priorities, statuses, and deadlines.'
          }
          actionLabel={hasActiveFilters ? 'Reset Filters' : 'Create Task'}
          onAction={hasActiveFilters ? clearFilters : () => openCreateModal()}
        />
      ) : viewMode === 'list' ? (
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredTasks.map((task) => {
              const due = formatDueLabel(task.dueDate, task.status);
              const isCompleted = task.status === 'COMPLETED';
              const isPop = recentlyCompletedId === task.id;
              return (
                <div
                  key={task.id}
                  className={`group relative flex flex-col gap-3 px-4 py-3.5 transition hover:bg-slate-50/80 dark:hover:bg-slate-800/40 sm:flex-row sm:items-center sm:justify-between sm:px-5 ${
                    isCompleted ? 'opacity-75' : ''
                  }`}
                >
                  <div
                    className={`absolute top-2 bottom-2 left-0 w-1 rounded-r ${
                      PRIORITY_CONFIG[task.priority].barClass
                    }`}
                  />

                  <div className="flex min-w-0 flex-1 items-start gap-3.5 pl-1.5 sm:items-center">
                    <button
                      type="button"
                      onClick={() => toggleCompleted(task)}
                      aria-label={isCompleted ? 'Mark incomplete' : 'Mark completed'}
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition sm:mt-0 ${
                        isCompleted
                          ? 'border-emerald-500 bg-emerald-500 text-white'
                          : 'border-slate-300 bg-white hover:border-indigo-500 dark:border-slate-600 dark:bg-slate-800'
                      } ${isPop ? 'animate-check-pop' : ''}`}
                    >
                      {isCompleted && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                    </button>

                    <div
                      onClick={() => openDetailDrawer(task)}
                      className="min-w-0 flex-1 cursor-pointer"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`truncate text-sm font-semibold ${
                            isCompleted
                              ? 'text-slate-400 line-through dark:text-slate-500'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {task.title}
                        </span>
                        {task.isOverdue && <OverdueBadge />}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                        <CategoryBadge category={task.category} />
                        <span
                          className={
                            due.urgent
                              ? 'font-semibold text-rose-600 dark:text-rose-400'
                              : 'text-slate-500 dark:text-slate-400'
                          }
                        >
                          {due.text}
                        </span>
                        {task.tags.slice(0, 3).map((tag) => (
                          <span
                            key={tag}
                            className="text-[11px] text-slate-400 dark:text-slate-500"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pl-9 sm:justify-end sm:pl-0">
                    <div className="flex items-center gap-2">
                      <PriorityBadge priority={task.priority} />
                      <select
                        aria-label={`Change status for ${task.title}`}
                        value={task.status}
                        onChange={(e) =>
                          updateTaskStatus(task.id, e.target.value as TaskStatus)
                        }
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-700 outline-none transition hover:border-indigo-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        <option value="TODO">To Do</option>
                        <option value="IN_PROGRESS">In Progress</option>
                        <option value="COMPLETED">Completed</option>
                      </select>
                    </div>
                    <div className="flex items-center gap-1 sm:opacity-75 sm:group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => openEditModal(task)}
                        className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-200/70 hover:text-indigo-600 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-indigo-400"
                        aria-label={`Edit ${task.title}`}
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => requestDeleteTask(task)}
                        className="rounded-lg p-1.5 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-950/60 dark:hover:text-rose-400"
                        aria-label={`Delete ${task.title}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredTasks.map((task) => {
            const due = formatDueLabel(task.dueDate, task.status);
            const isCompleted = task.status === 'COMPLETED';
            const isPop = recentlyCompletedId === task.id;
            return (
              <div
                key={task.id}
                className={`group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-500/30 ${
                  isCompleted ? 'opacity-80' : ''
                }`}
              >
                <div
                  className={`absolute top-0 right-0 left-0 h-1 ${
                    PRIORITY_CONFIG[task.priority].barClass
                  }`}
                />

                <div>
                  <div className="flex items-start justify-between gap-2 pt-1">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleCompleted(task)}
                        aria-label={isCompleted ? 'Mark incomplete' : 'Mark completed'}
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                          isCompleted
                            ? 'border-emerald-500 bg-emerald-500 text-white'
                            : 'border-slate-300 bg-white hover:border-indigo-500 dark:border-slate-600 dark:bg-slate-800'
                        } ${isPop ? 'animate-check-pop' : ''}`}
                      >
                        {isCompleted && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                      </button>
                      <CategoryBadge category={task.category} />
                    </div>
                    <PriorityBadge priority={task.priority} />
                  </div>

                  <button
                    type="button"
                    onClick={() => openDetailDrawer(task)}
                    className="mt-3 block w-full text-left"
                  >
                    <h3
                      className={`text-base font-bold leading-snug ${
                        isCompleted
                          ? 'text-slate-400 line-through dark:text-slate-500'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {task.title}
                    </h3>
                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                      {task.description || 'No description added.'}
                    </p>
                  </button>
                </div>

                <div className="mt-4 space-y-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                  {task.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {task.tags.slice(0, 3).map((tag) => (
                        <span
                          key={tag}
                          className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <select
                        aria-label={`Change status for ${task.title}`}
                        value={task.status}
                        onChange={(e) =>
                          updateTaskStatus(task.id, e.target.value as TaskStatus)
                        }
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-700 outline-none hover:border-indigo-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        <option value="TODO">To Do</option>
                        <option value="IN_PROGRESS">In Progress</option>
                        <option value="COMPLETED">Completed</option>
                      </select>
                      {task.isOverdue && <OverdueBadge />}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(task)}
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-800"
                        aria-label="Edit task"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => requestDeleteTask(task)}
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60"
                        aria-label="Delete task"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <p
                    className={`text-[11px] font-medium ${
                      due.urgent
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-slate-400'
                    }`}
                  >
                    Due: {due.text}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
