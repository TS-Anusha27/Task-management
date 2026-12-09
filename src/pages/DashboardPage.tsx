import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  Kanban,
  Layers,
  ListTodo,
  Plus,
  TrendingUp,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTasks } from '../context/TasksContext';
import { useTaskUi } from '../context/TaskUiContext';
import { formatDueLabel, formatRelative } from '../lib/formatters';
import { CategoryBadge, OverdueBadge, PriorityBadge, StatusBadge } from '../components/ui/Badges';
import { EmptyState } from '../components/ui/EmptyState';
import { DashboardSkeleton } from '../components/ui/Skeleton';

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export function DashboardPage() {
  const { user } = useAuth();
  const { stats, isLoadingStats, updateTaskStatus, recentlyCompletedId } = useTasks();
  const { openCreateModal, openDetailDrawer } = useTaskUi();

  const firstName = user?.name?.split(' ')[0] || 'there';

  const maxChartValue = useMemo(() => {
    if (!stats?.weeklyActivity.length) return 4;
    const peak = Math.max(
      ...stats.weeklyActivity.flatMap((d) => [d.created, d.completed]),
      1
    );
    return Math.max(peak, 3);
  }, [stats]);

  if (isLoadingStats && !stats) {
    return (
      <div className="space-y-6">
        <div className="h-28 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-slate-800/70" />
        <DashboardSkeleton />
      </div>
    );
  }

  const statCards = [
    {
      label: 'Total Tasks',
      value: stats?.total ?? 0,
      hint: `${stats?.categoryBreakdown.length ?? 0} active categories`,
      icon: Layers,
      to: '/tasks',
      accent: 'text-indigo-600 bg-indigo-50 dark:text-indigo-400 dark:bg-indigo-950/60',
    },
    {
      label: 'Completed',
      value: stats?.completed ?? 0,
      hint: `${stats?.completionRate ?? 0}% completion rate`,
      icon: CheckCircle2,
      to: '/tasks?status=COMPLETED',
      accent: 'text-emerald-600 bg-emerald-50 dark:text-emerald-400 dark:bg-emerald-950/60',
    },
    {
      label: 'Pending',
      value: stats?.pending ?? 0,
      hint: `${stats?.inProgress ?? 0} in progress • ${stats?.todo ?? 0} to do`,
      icon: Clock,
      to: '/tasks?status=IN_PROGRESS',
      accent: 'text-amber-600 bg-amber-50 dark:text-amber-400 dark:bg-amber-950/60',
    },
    {
      label: 'Overdue',
      value: stats?.overdue ?? 0,
      hint: stats?.overdue ? 'Needs immediate attention' : 'All deadlines on track',
      icon: AlertCircle,
      to: '/tasks?overdue=true',
      accent:
        (stats?.overdue ?? 0) > 0
          ? 'text-rose-600 bg-rose-50 dark:text-rose-400 dark:bg-rose-950/60'
          : 'text-slate-600 bg-slate-100 dark:text-slate-400 dark:bg-slate-800',
      highlightBorder: (stats?.overdue ?? 0) > 0,
    },
  ];

  const completionPct = stats?.completionRate ?? 0;
  const ringRadius = 42;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (completionPct / 100) * ringCircumference;

  return (
    <div className="space-y-6 animate-fade-slide">
      {/* Personalized Welcome Header */}
      <section className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-gradient-to-br from-[#0B1120] via-[#131C33] to-[#1E1B4B] p-6 text-white shadow-lg dark:border-slate-800 sm:p-7">
        <div className="pointer-events-none absolute -top-16 right-8 h-56 w-56 rounded-full bg-indigo-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-12 left-1/3 h-40 w-40 rounded-full bg-violet-500/15 blur-3xl" />
        <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-indigo-300">
              {new Date().toLocaleDateString('en-US', {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
              })}
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {getGreeting()}, {firstName}
            </h1>
            <p className="mt-1.5 text-sm text-slate-300">
              {stats?.dueToday
                ? `You have ${stats.dueToday} task${stats.dueToday > 1 ? 's' : ''} due today and ${stats.pending} active in your pipeline.`
                : stats?.pending
                ? `You have ${stats.pending} active task${stats.pending > 1 ? 's' : ''} across your workspace.`
                : 'Your workspace is clear. Create a new task to get momentum going.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/board"
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur-xs transition hover:bg-white/15 active:scale-[0.98]"
            >
              <Kanban className="h-4 w-4 text-indigo-300" />
              Open Board
            </Link>
            <button
              type="button"
              onClick={() => openCreateModal()}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/30 transition hover:bg-indigo-400 active:scale-[0.98]"
            >
              <Plus className="h-4 w-4" />
              Quick Add Task
            </button>
          </div>
        </div>
      </section>

      {/* Overdue Attention Strip */}
      {stats && stats.overdue > 0 && (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-rose-200/90 bg-rose-50/70 px-4 py-3 text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/35 dark:text-rose-200 sm:flex-row sm:items-center sm:px-5">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600 dark:bg-rose-900/60 dark:text-rose-300">
              <AlertTriangle className="h-4 w-4" />
            </div>
            <p className="text-xs font-medium sm:text-sm">
              <span className="font-bold">
                {stats.overdue} overdue task{stats.overdue > 1 ? 's' : ''}
              </span>{' '}
              passed deadline. Review and reprioritize to stay on schedule.
            </p>
          </div>
          <Link
            to="/tasks?overdue=true"
            className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-700 sm:self-auto"
          >
            Review Overdue
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {/* KPI Stat Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              to={card.to}
              className={`group rounded-2xl border bg-white p-5 shadow-xs transition duration-200 hover:-translate-y-0.5 hover:shadow-md dark:bg-slate-900 ${
                card.highlightBorder
                  ? 'border-rose-200 dark:border-rose-900/60'
                  : 'border-slate-200/80 dark:border-slate-800'
              }`}
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {card.label}
                  </p>
                  <p className="mt-2 font-display text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                    {card.value}
                  </p>
                </div>
                <div className={`rounded-xl p-2.5 transition group-hover:scale-105 ${card.accent}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>{card.hint}</span>
                <ArrowRight className="h-3.5 w-3.5 opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
              </div>
            </Link>
          );
        })}
      </section>

      {/* Progress & Activity Charts */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* 7-Day Momentum Bar Chart */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
                <TrendingUp className="h-4 w-4 text-indigo-500" />
                7-Day Task Velocity
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tasks created vs. completed over the past week
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs font-medium">
              <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                <span className="h-2.5 w-2.5 rounded-xs bg-indigo-500" />
                Created
              </span>
              <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500" />
                Completed
              </span>
            </div>
          </div>

          <div className="relative mt-6 grid grid-cols-7 gap-2 sm:gap-4">
            {(stats?.weeklyActivity ?? []).map((day) => {
              const createdHeight = Math.round((day.created / maxChartValue) * 100);
              const completedHeight = Math.round((day.completed / maxChartValue) * 100);
              return (
                <div
                  key={day.date}
                  className="group flex flex-col items-center gap-2"
                  title={`${day.label} (${day.date}): ${day.created} created, ${day.completed} completed`}
                >
                  <div className="relative flex h-40 w-full items-end justify-center gap-1.5 rounded-xl border border-slate-100 bg-slate-50/70 px-1.5 pt-6 pb-1.5 transition group-hover:border-indigo-200 group-hover:bg-indigo-50/30 dark:border-slate-800/80 dark:bg-slate-800/40 dark:group-hover:border-indigo-500/30">
                    {/* Horizontal subtle guide */}
                    <div className="pointer-events-none absolute inset-x-2 top-1/2 border-t border-dashed border-slate-200/70 dark:border-slate-700/60" />

                    <div className="relative z-10 flex h-full flex-col items-center justify-end">
                      {day.created > 0 && (
                        <span className="mb-1 font-mono text-[10px] font-semibold text-indigo-600 dark:text-indigo-300">
                          {day.created}
                        </span>
                      )}
                      <div
                        className="w-3 rounded-t-md bg-gradient-to-t from-indigo-600 to-indigo-400 transition-all duration-500 sm:w-4"
                        style={{
                          height: `${day.created > 0 ? Math.max(createdHeight * 0.78, 12) : 4}%`,
                        }}
                      />
                    </div>

                    <div className="relative z-10 flex h-full flex-col items-center justify-end">
                      {day.completed > 0 && (
                        <span className="mb-1 font-mono text-[10px] font-semibold text-emerald-600 dark:text-emerald-300">
                          {day.completed}
                        </span>
                      )}
                      <div
                        className="w-3 rounded-t-md bg-gradient-to-t from-emerald-600 to-emerald-400 transition-all duration-500 sm:w-4"
                        style={{
                          height: `${day.completed > 0 ? Math.max(completedHeight * 0.78, 12) : 4}%`,
                        }}
                      />
                    </div>
                  </div>
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {day.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Completion Ring & Breakdown */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Completion Overview
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Progress rate, priority & category split
            </p>
          </div>

          <div className="my-5 flex items-center gap-5">
            <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
              <svg className="h-28 w-28 -rotate-90" viewBox="0 0 104 104">
                <circle
                  cx="52"
                  cy="52"
                  r={ringRadius}
                  fill="none"
                  strokeWidth="10"
                  className="stroke-slate-100 dark:stroke-slate-800"
                />
                <circle
                  cx="52"
                  cy="52"
                  r={ringRadius}
                  fill="none"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="stroke-indigo-600 transition-all duration-700 dark:stroke-indigo-400"
                />
              </svg>
              <div className="absolute text-center">
                <span className="font-display text-xl font-extrabold text-slate-900 dark:text-white">
                  {completionPct}%
                </span>
                <p className="text-[10px] font-medium text-slate-400">Done</p>
              </div>
            </div>

            <div className="flex-1 space-y-2.5 text-xs">
              {[
                {
                  label: 'High Priority',
                  count: stats?.priorityBreakdown.HIGH ?? 0,
                  color: 'bg-rose-500',
                },
                {
                  label: 'Medium Priority',
                  count: stats?.priorityBreakdown.MEDIUM ?? 0,
                  color: 'bg-amber-500',
                },
                {
                  label: 'Low Priority',
                  count: stats?.priorityBreakdown.LOW ?? 0,
                  color: 'bg-sky-500',
                },
              ].map((item) => {
                const pct =
                  stats && stats.total > 0
                    ? Math.round((item.count / stats.total) * 100)
                    : 0;
                return (
                  <div key={item.label}>
                    <div className="flex justify-between font-medium">
                      <span className="text-slate-600 dark:text-slate-300">{item.label}</span>
                      <span className="font-mono text-slate-900 dark:text-white">{item.count}</span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className={`h-full rounded-full ${item.color} transition-all duration-500`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {stats && stats.categoryBreakdown.length > 0 && (
            <div className="space-y-2 border-t border-slate-100 pt-3.5 dark:border-slate-800">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Top Categories
              </p>
              <div className="space-y-2">
                {stats.categoryBreakdown.slice(0, 3).map((cat) => {
                  const catPct =
                    cat.total > 0 ? Math.round((cat.completed / cat.total) * 100) : 0;
                  return (
                    <div key={cat.category} className="text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-slate-700 dark:text-slate-300">
                          {cat.category}
                        </span>
                        <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          {cat.completed}/{cat.total}
                        </span>
                      </div>
                      <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className="h-full rounded-full bg-indigo-500 transition-all duration-500"
                          style={{ width: `${catPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Upcoming Deadlines & Recent Tasks */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Upcoming Deadlines */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-indigo-500" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Upcoming & Overdue Deadlines
              </h2>
            </div>
            <Link
              to="/calendar"
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
            >
              View Calendar
            </Link>
          </div>

          {!stats ||
          (stats.overdueTasks.length === 0 && stats.upcomingDeadlines.length === 0) ? (
            <EmptyState
              icon={CalendarClock}
              title="No upcoming deadlines"
              description="Schedule a task with a due date to keep track of milestones."
              actionLabel="Add Task"
              onAction={() => openCreateModal()}
            />
          ) : (
            <div className="space-y-2.5">
              {[...stats.overdueTasks, ...stats.upcomingDeadlines]
                .slice(0, 6)
                .map((task) => {
                  const due = formatDueLabel(task.dueDate, task.status);
                  const isPop = recentlyCompletedId === task.id;
                  return (
                    <div
                      key={task.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/50 p-3 transition hover:border-indigo-200 hover:bg-white dark:border-slate-800 dark:bg-slate-800/30 dark:hover:border-indigo-500/30 dark:hover:bg-slate-800/60"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <button
                          type="button"
                          onClick={() => updateTaskStatus(task.id, 'COMPLETED')}
                          title="Mark completed"
                          aria-label={`Complete ${task.title}`}
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-slate-300 transition hover:border-emerald-500 hover:bg-emerald-50 dark:border-slate-600 dark:hover:border-emerald-400 ${
                            isPop
                              ? 'animate-check-pop border-emerald-500 bg-emerald-500 text-white'
                              : ''
                          }`}
                        />
                        <button
                          type="button"
                          onClick={() => openDetailDrawer(task)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                            {task.title}
                          </p>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs">
                            <span
                              className={
                                due.urgent
                                  ? 'font-semibold text-rose-600 dark:text-rose-400'
                                  : 'text-slate-500 dark:text-slate-400'
                              }
                            >
                              {due.text}
                            </span>
                            <span className="text-slate-300 dark:text-slate-700">•</span>
                            <span className="text-slate-500 dark:text-slate-400">
                              {task.category}
                            </span>
                          </div>
                        </button>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {task.isOverdue && <OverdueBadge />}
                        <PriorityBadge priority={task.priority} />
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </div>

        {/* Recent Tasks */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ListTodo className="h-4 w-4 text-indigo-500" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Recent Activity
              </h2>
            </div>
            <Link
              to="/tasks"
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
            >
              View All Tasks
            </Link>
          </div>

          {!stats || stats.recentTasks.length === 0 ? (
            <EmptyState
              icon={ListTodo}
              title="No tasks yet"
              description="Create your first task to start tracking progress in your dashboard."
              actionLabel="Create First Task"
              onAction={() => openCreateModal()}
            />
          ) : (
            <div className="space-y-2.5">
              {stats.recentTasks.map((task) => (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => openDetailDrawer(task)}
                  className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/50 p-3 text-left transition hover:border-indigo-200 hover:bg-white dark:border-slate-800 dark:bg-slate-800/30 dark:hover:border-indigo-500/30 dark:hover:bg-slate-800/60"
                >
                  <div className="min-w-0 flex-1">
                    <p
                      className={`truncate text-sm font-semibold ${
                        task.status === 'COMPLETED'
                          ? 'text-slate-400 line-through dark:text-slate-500'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {task.title}
                    </p>
                    <div className="mt-1 flex items-center gap-2">
                      <CategoryBadge category={task.category} />
                      <span className="text-[11px] text-slate-400">
                        Updated {formatRelative(task.updatedAt)}
                      </span>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <StatusBadge status={task.status} />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
