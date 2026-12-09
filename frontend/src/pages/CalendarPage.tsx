import { useMemo, useState } from 'react';
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import { CalendarDays, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useTasks } from '../context/TasksContext';
import { useTaskUi } from '../context/TaskUiContext';
import { PRIORITY_CONFIG } from '../lib/formatters';
import { PriorityBadge, StatusBadge } from '../components/ui/Badges';

export function CalendarPage() {
  const { tasks } = useTasks();
  const { openCreateModal, openDetailDrawer } = useTaskUi();

  const [currentMonth, setCurrentMonth] = useState(() => new Date());
  const [selectedDay, setSelectedDay] = useState(() => new Date());

  const calendarDays = useMemo(() => {
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(currentMonth);
    return eachDayOfInterval({
      start: startOfWeek(monthStart, { weekStartsOn: 0 }),
      end: endOfWeek(monthEnd, { weekStartsOn: 0 }),
    });
  }, [currentMonth]);

  const tasksByDate = useMemo(() => {
    const map = new Map<string, typeof tasks>();
    for (const task of tasks) {
      const key = format(new Date(task.dueDate), 'yyyy-MM-dd');
      const existing = map.get(key) || [];
      existing.push(task);
      map.set(key, existing);
    }
    return map;
  }, [tasks]);

  const selectedDayTasks = useMemo(() => {
    const key = format(selectedDay, 'yyyy-MM-dd');
    return tasksByDate.get(key) || [];
  }, [selectedDay, tasksByDate]);

  return (
    <div className="space-y-5 animate-fade-slide">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Task Calendar
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Visual schedule of upcoming deadlines and completed milestones.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white p-1 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setCurrentMonth((m) => subMonths(m, 1))}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Previous month"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                const now = new Date();
                setCurrentMonth(now);
                setSelectedDay(now);
              }}
              className="px-3 py-1 text-xs font-semibold text-slate-700 hover:text-indigo-600 dark:text-slate-200"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setCurrentMonth((m) => addMonths(m, 1))}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Next month"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => openCreateModal('TODO', selectedDay)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" />
            Add Task
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-4">
        {/* Monthly Grid */}
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900 xl:col-span-3">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {format(currentMonth, 'MMMM yyyy')}
            </h2>
            <span className="text-xs font-medium text-slate-400">
              Tap a day to view or schedule
            </span>
          </div>

          <div className="grid grid-cols-7 border-b border-slate-100 bg-slate-50/70 text-center text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400 sm:text-xs">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="py-2.5">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-slate-100 dark:divide-slate-800">
            {calendarDays.map((day) => {
              const key = format(day, 'yyyy-MM-dd');
              const dayTasks = tasksByDate.get(key) || [];
              const inMonth = isSameMonth(day, currentMonth);
              const selected = isSameDay(day, selectedDay);
              const today = isToday(day);

              return (
                <div
                  key={key}
                  onClick={() => setSelectedDay(day)}
                  className={`min-h-[64px] cursor-pointer p-1.5 transition sm:min-h-[108px] sm:p-2 ${
                    !inMonth
                      ? 'bg-slate-50/50 text-slate-400 dark:bg-slate-950/30 dark:text-slate-600'
                      : 'hover:bg-indigo-50/40 dark:hover:bg-slate-800/40'
                  } ${
                    selected
                      ? 'bg-indigo-50/70 ring-2 ring-inset ring-indigo-500/60 dark:bg-indigo-950/30'
                      : ''
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                        today
                          ? 'bg-indigo-600 text-white'
                          : inMonth
                          ? 'text-slate-700 dark:text-slate-200'
                          : 'text-slate-400 dark:text-slate-600'
                      }`}
                    >
                      {format(day, 'd')}
                    </span>
                    {dayTasks.length > 0 && (
                      <span className="hidden text-[10px] font-semibold text-slate-400 sm:inline">
                        {dayTasks.length}
                      </span>
                    )}
                  </div>

                  {/* Mobile compact dots */}
                  {dayTasks.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1 px-0.5 sm:hidden">
                      {dayTasks.slice(0, 4).map((task) => (
                        <span
                          key={task.id}
                          className={`h-1.5 w-1.5 rounded-full ${
                            task.status === 'COMPLETED'
                              ? 'bg-emerald-500'
                              : PRIORITY_CONFIG[task.priority].barClass
                          }`}
                        />
                      ))}
                    </div>
                  )}

                  {/* Desktop & tablet task chips */}
                  <div className="mt-1.5 hidden space-y-1 sm:block">
                    {dayTasks.slice(0, 3).map((task) => (
                      <button
                        key={task.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openDetailDrawer(task);
                        }}
                        className={`flex w-full items-center gap-1.5 truncate rounded-md px-1.5 py-0.5 text-left text-[11px] font-medium transition ${
                          task.status === 'COMPLETED'
                            ? 'bg-slate-100 text-slate-400 line-through dark:bg-slate-800 dark:text-slate-500'
                            : task.isOverdue
                            ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                            : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                            PRIORITY_CONFIG[task.priority].barClass
                          }`}
                        />
                        <span className="truncate">{task.title}</span>
                      </button>
                    ))}
                    {dayTasks.length > 3 && (
                      <p className="px-1 text-[10px] font-semibold text-slate-400">
                        +{dayTasks.length - 3} more
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Selected Day Agenda */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-indigo-500" />
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {format(selectedDay, 'EEEE, MMM d')}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {selectedDayTasks.length} task{selectedDayTasks.length === 1 ? '' : 's'} due
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => openCreateModal('TODO', selectedDay)}
              className="rounded-lg bg-indigo-50 p-1.5 text-indigo-600 transition hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300"
              title={`Schedule task on ${format(selectedDay, 'MMM d')}`}
              aria-label={`Schedule task on ${format(selectedDay, 'MMM d')}`}
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-4 space-y-2.5">
            {selectedDayTasks.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center dark:border-slate-800">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No tasks scheduled for this date.
                </p>
                <button
                  type="button"
                  onClick={() => openCreateModal('TODO', selectedDay)}
                  className="mt-3 inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-600 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Schedule for {format(selectedDay, 'MMM d')}
                </button>
              </div>
            ) : (
              selectedDayTasks.map((task) => (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => openDetailDrawer(task)}
                  className="w-full rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-left transition hover:border-indigo-300 hover:bg-white dark:border-slate-800 dark:bg-slate-800/40 dark:hover:bg-slate-800"
                >
                  <p
                    className={`text-sm font-semibold ${
                      task.status === 'COMPLETED'
                        ? 'text-slate-400 line-through'
                        : 'text-slate-900 dark:text-white'
                    }`}
                  >
                    {task.title}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {format(new Date(task.dueDate), 'h:mm a')} • {task.category}
                  </p>
                  <div className="mt-2 flex items-center gap-1.5">
                    <PriorityBadge priority={task.priority} />
                    <StatusBadge status={task.status} />
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
