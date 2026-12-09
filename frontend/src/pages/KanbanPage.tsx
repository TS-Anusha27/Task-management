import { useMemo, useState } from 'react';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  GripVertical,
  Plus,
  Search,
} from 'lucide-react';
import { useTasks } from '../context/TasksContext';
import { useTaskUi } from '../context/TaskUiContext';
import { formatDueLabel, PRIORITY_CONFIG } from '../lib/formatters';
import type { Task, TaskPriority, TaskStatus } from '../types';
import { CategoryBadge, OverdueBadge, PriorityBadge } from '../components/ui/Badges';

const COLUMNS: Array<{
  id: TaskStatus;
  title: string;
  subtitle: string;
  icon: typeof Circle;
  accentClass: string;
  dotClass: string;
}> = [
  {
    id: 'TODO',
    title: 'To Do',
    subtitle: 'Queued & ready to start',
    icon: Circle,
    accentClass: 'border-t-slate-400 dark:border-t-slate-500',
    dotClass: 'bg-slate-400',
  },
  {
    id: 'IN_PROGRESS',
    title: 'In Progress',
    subtitle: 'Currently active work',
    icon: Clock,
    accentClass: 'border-t-indigo-500',
    dotClass: 'bg-indigo-500',
  },
  {
    id: 'COMPLETED',
    title: 'Completed',
    subtitle: 'Finished & verified',
    icon: CheckCircle2,
    accentClass: 'border-t-emerald-500',
    dotClass: 'bg-emerald-500',
  },
];

function KanbanCard({
  task,
  isOverlay = false,
  onOpen,
  onQuickMove,
}: {
  task: Task;
  isOverlay?: boolean;
  onOpen?: (task: Task) => void;
  onQuickMove?: (taskId: string, status: TaskStatus) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: task.id,
    data: { task },
    disabled: isOverlay,
  });

  const style = transform
    ? { transform: CSS.Translate.toString(transform) }
    : undefined;

  const due = formatDueLabel(task.dueDate, task.status);
  const isCompleted = task.status === 'COMPLETED';

  return (
    <div
      ref={isOverlay ? undefined : setNodeRef}
      style={style}
      className={`group relative overflow-hidden rounded-xl border bg-white p-4 shadow-xs transition dark:bg-slate-900 ${
        isDragging
          ? 'opacity-40 ring-2 ring-indigo-400'
          : isOverlay
          ? 'rotate-1 cursor-grabbing border-indigo-400 shadow-2xl ring-2 ring-indigo-500/30'
          : 'border-slate-200/80 hover:border-indigo-300 hover:shadow-md dark:border-slate-800 dark:hover:border-indigo-500/40'
      }`}
    >
      <div
        className={`absolute top-0 bottom-0 left-0 w-1 ${
          PRIORITY_CONFIG[task.priority].barClass
        }`}
      />

      <div className="pl-1.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <PriorityBadge priority={task.priority} />
            {task.isOverdue && <OverdueBadge />}
          </div>
          <button
            type="button"
            {...(isOverlay ? {} : attributes)}
            {...(isOverlay ? {} : listeners)}
            className="cursor-grab touch-none rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 active:cursor-grabbing dark:hover:bg-slate-800"
            aria-label="Drag task"
            title="Drag to move column"
          >
            <GripVertical className="h-4 w-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => onOpen?.(task)}
          className="mt-2 block w-full text-left"
        >
          <h4
            className={`text-sm font-bold leading-snug ${
              isCompleted
                ? 'text-slate-400 line-through dark:text-slate-500'
                : 'text-slate-900 dark:text-white'
            }`}
          >
            {task.title}
          </h4>
          {task.description && (
            <p className="mt-1 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
              {task.description}
            </p>
          )}
        </button>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <CategoryBadge category={task.category} />
          {task.tags.slice(0, 2).map((tag) => (
            <span
              key={tag}
              className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400"
            >
              #{tag}
            </span>
          ))}
        </div>

        <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 dark:border-slate-800">
          <span
            className={`inline-flex items-center gap-1 text-[11px] font-medium ${
              due.urgent
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Calendar className="h-3 w-3" />
            {due.text}
          </span>

          {onQuickMove && (
            <select
              aria-label={`Move ${task.title} status`}
              value={task.status}
              onChange={(e) => onQuickMove(task.id, e.target.value as TaskStatus)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] font-medium text-slate-600 outline-none hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
            >
              <option value="TODO">To Do</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="COMPLETED">Completed</option>
            </select>
          )}
        </div>
      </div>
    </div>
  );
}

function KanbanColumn({
  column,
  tasks,
  onAddTask,
  onOpenTask,
  onQuickMove,
}: {
  column: (typeof COLUMNS)[number];
  tasks: Task[];
  onAddTask: (status: TaskStatus) => void;
  onOpenTask: (task: Task) => void;
  onQuickMove: (taskId: string, status: TaskStatus) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: column.id });

  return (
    <div
      ref={setNodeRef}
      className={`flex min-h-[460px] flex-col rounded-2xl border border-t-4 bg-slate-100/75 p-3.5 transition dark:bg-slate-900/60 ${
        column.accentClass
      } ${
        isOver
          ? 'border-indigo-400 bg-indigo-50/70 ring-2 ring-indigo-500/20 dark:border-indigo-500 dark:bg-indigo-950/30'
          : 'border-slate-200/80 dark:border-slate-800'
      }`}
    >
      <div className="mb-3 flex items-center justify-between px-1">
        <div>
          <div className="flex items-center gap-2">
            <span className={`h-2 w-2 rounded-full ${column.dotClass}`} />
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              {column.title}
            </h3>
            <span className="rounded-full bg-white px-2 py-0.5 text-xs font-bold text-slate-700 shadow-2xs dark:bg-slate-800 dark:text-slate-200">
              {tasks.length}
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {column.subtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onAddTask(column.id)}
          className="rounded-lg p-1.5 text-slate-500 transition hover:bg-white hover:text-indigo-600 dark:text-slate-400 dark:hover:bg-slate-800"
          title={`Add task to ${column.title}`}
          aria-label={`Add task to ${column.title}`}
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-3">
        {tasks.length === 0 ? (
          <div className="flex h-32 items-center justify-center rounded-xl border border-dashed border-slate-300/80 bg-white/40 px-4 text-center text-xs text-slate-400 dark:border-slate-700 dark:bg-slate-900/30">
            Drag a task here or click + to add one
          </div>
        ) : (
          tasks.map((task) => (
            <KanbanCard
              key={task.id}
              task={task}
              onOpen={onOpenTask}
              onQuickMove={onQuickMove}
            />
          ))
        )}
      </div>

      <button
        type="button"
        onClick={() => onAddTask(column.id)}
        className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300/80 py-2 text-xs font-semibold text-slate-500 transition hover:border-indigo-400 hover:bg-white hover:text-indigo-600 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
      >
        <Plus className="h-3.5 w-3.5" />
        Add to {column.title}
      </button>
    </div>
  );
}

export function KanbanPage() {
  const { tasks, updateTaskStatus } = useTasks();
  const { openCreateModal, openDetailDrawer } = useTaskUi();

  const [activeId, setActiveId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<'' | TaskPriority>('');
  const [overdueOnly, setOverdueOnly] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
    useSensor(KeyboardSensor)
  );

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks
      .filter((t) => {
        if (priorityFilter && t.priority !== priorityFilter) return false;
        if (overdueOnly && !t.isOverdue) return false;
        if (q) {
          const hit =
            t.title.toLowerCase().includes(q) ||
            t.category.toLowerCase().includes(q) ||
            t.tags.some((tag) => tag.toLowerCase().includes(q));
          if (!hit) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.position !== b.position) return a.position - b.position;
        return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
      });
  }, [tasks, search, priorityFilter, overdueOnly]);

  const overdueCount = useMemo(
    () => tasks.filter((t) => t.isOverdue).length,
    [tasks]
  );

  const activeTask = activeId
    ? tasks.find((t) => t.id === activeId) || null
    : null;

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(String(event.active.id));
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveId(null);
    const { active, over } = event;
    if (!over) return;

    const draggedTaskId = String(active.id);
    const overId = String(over.id);

    let targetStatus: TaskStatus | null = null;
    if (overId === 'TODO' || overId === 'IN_PROGRESS' || overId === 'COMPLETED') {
      targetStatus = overId;
    } else {
      const overTask = tasks.find((t) => t.id === overId);
      if (overTask) targetStatus = overTask.status;
    }

    const draggedTask = tasks.find((t) => t.id === draggedTaskId);
    if (!draggedTask || !targetStatus || draggedTask.status === targetStatus) {
      return;
    }

    const targetColTasks = filteredTasks.filter((t) => t.status === targetStatus);
    const nextPosition = targetColTasks.length;

    updateTaskStatus(draggedTaskId, targetStatus, nextPosition);
  };

  return (
    <div className="space-y-5 animate-fade-slide">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Kanban Board
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Drag and drop tasks across columns to update workflow status in real time.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {overdueCount > 0 && (
            <button
              type="button"
              onClick={() => setOverdueOnly((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                overdueOnly
                  ? 'border-rose-400 bg-rose-600 text-white'
                  : 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300'
              }`}
            >
              <AlertCircle className="h-3.5 w-3.5" />
              {overdueCount} Overdue
            </button>
          )}
          <button
            type="button"
            onClick={() => openCreateModal('TODO')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-indigo-500/20 transition hover:bg-indigo-700 active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" />
            Add Task
          </button>
        </div>
      </div>

      {/* Board Filter Strip */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter board cards..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-1.5 pr-3 pl-9 text-sm outline-none focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800/60 dark:text-white"
          />
        </div>

        <div className="flex items-center gap-1.5">
          {(['', 'HIGH', 'MEDIUM', 'LOW'] as const).map((p) => (
            <button
              key={p || 'ALL'}
              type="button"
              onClick={() => setPriorityFilter(p)}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                priorityFilter === p
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {p === '' ? 'All' : p.charAt(0) + p.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
      </div>

      {/* 3-Column Kanban Grid */}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {COLUMNS.map((col) => (
            <KanbanColumn
              key={col.id}
              column={col}
              tasks={filteredTasks.filter((t) => t.status === col.id)}
              onAddTask={(status) => openCreateModal(status)}
              onOpenTask={(task) => openDetailDrawer(task)}
              onQuickMove={(id, status) => updateTaskStatus(id, status)}
            />
          ))}
        </div>

        <DragOverlay>
          {activeTask ? <KanbanCard task={activeTask} isOverlay /> : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
}
