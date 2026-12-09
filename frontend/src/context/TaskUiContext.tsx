import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { TaskDetailDrawer } from '../components/tasks/TaskDetailDrawer';
import { TaskFormModal } from '../components/tasks/TaskFormModal';
import { CommandSearchModal } from '../components/tasks/CommandSearchModal';
import { useTasks } from './TasksContext';
import type { CreateTaskPayload, Task, TaskStatus } from '../types';

interface TaskUiContextValue {
  openCreateModal: (defaultStatus?: TaskStatus, defaultDueDate?: Date) => void;
  openEditModal: (task: Task) => void;
  openDetailDrawer: (task: Task) => void;
  requestDeleteTask: (task: Task) => void;
  openSearchModal: () => void;
}

const TaskUiContext = createContext<TaskUiContextValue | null>(null);

export function TaskUiProvider({ children }: { children: ReactNode }) {
  const {
    tasks,
    categories,
    createTask,
    updateTask,
    updateTaskStatus,
    deleteTask,
  } = useTasks();

  const [formOpen, setFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [defaultStatus, setDefaultStatus] = useState<TaskStatus>('TODO');
  const [defaultDueDate, setDefaultDueDate] = useState<Date | null>(null);
  const [detailTaskId, setDetailTaskId] = useState<string | null>(null);
  const [deletingTask, setDeletingTask] = useState<Task | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const detailTask = detailTaskId
    ? tasks.find((t) => t.id === detailTaskId) || null
    : null;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const openCreateModal = useCallback((status: TaskStatus = 'TODO', due?: Date) => {
    setEditingTask(null);
    setDefaultStatus(status);
    setDefaultDueDate(due ?? null);
    setFormOpen(true);
  }, []);

  const openEditModal = useCallback((task: Task) => {
    setEditingTask(task);
    setDefaultDueDate(null);
    setFormOpen(true);
  }, []);

  const openDetailDrawer = useCallback((task: Task) => {
    setDetailTaskId(task.id);
  }, []);

  const requestDeleteTask = useCallback((task: Task) => {
    setDeletingTask(task);
  }, []);

  const openSearchModal = useCallback(() => {
    setSearchOpen(true);
  }, []);

  const handleFormSubmit = async (payload: CreateTaskPayload) => {
    if (editingTask) {
      await updateTask(editingTask.id, payload);
    } else {
      await createTask(payload);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingTask) return;
    setIsDeleting(true);
    try {
      const targetId = deletingTask.id;
      await deleteTask(targetId);
      if (detailTaskId === targetId) {
        setDetailTaskId(null);
      }
      setDeletingTask(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <TaskUiContext.Provider
      value={{
        openCreateModal,
        openEditModal,
        openDetailDrawer,
        requestDeleteTask,
        openSearchModal,
      }}
    >
      {children}

      <TaskFormModal
        isOpen={formOpen}
        initialTask={editingTask}
        defaultStatus={defaultStatus}
        defaultDueDate={defaultDueDate}
        existingCategories={categories}
        onClose={() => setFormOpen(false)}
        onSubmit={handleFormSubmit}
      />

      <TaskDetailDrawer
        task={detailTask}
        onClose={() => setDetailTaskId(null)}
        onEdit={(task) => {
          setDetailTaskId(null);
          openEditModal(task);
        }}
        onDelete={(task) => requestDeleteTask(task)}
        onStatusChange={async (taskId, status) => {
          await updateTaskStatus(taskId, status);
        }}
      />

      <CommandSearchModal
        isOpen={searchOpen}
        tasks={tasks}
        onClose={() => setSearchOpen(false)}
        onSelectTask={(task) => openDetailDrawer(task)}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingTask)}
        title="Delete this task?"
        description={
          deletingTask
            ? `"${deletingTask.title}" will be permanently removed from your workspace.`
            : ''
        }
        confirmLabel="Delete Task"
        isLoading={isDeleting}
        onCancel={() => setDeletingTask(null)}
        onConfirm={handleConfirmDelete}
      />
    </TaskUiContext.Provider>
  );
}

export function useTaskUi() {
  const ctx = useContext(TaskUiContext);
  if (!ctx) throw new Error('useTaskUi must be used inside TaskUiProvider');
  return ctx;
}
