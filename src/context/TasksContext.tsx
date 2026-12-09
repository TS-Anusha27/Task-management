import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { toast } from 'sonner';
import { tasksApi } from '../lib/api';
import type {
  CreateTaskPayload,
  DashboardStats,
  Task,
  TaskStatus,
  UpdateTaskPayload,
} from '../types';
import { useAuth } from './AuthContext';

export type SyncStatus = 'synced' | 'syncing' | 'offline';

interface TasksContextValue {
  tasks: Task[];
  categories: string[];
  stats: DashboardStats | null;
  isLoadingTasks: boolean;
  isLoadingStats: boolean;
  realtimeStatus: SyncStatus;
  refreshTasks: (silent?: boolean) => Promise<void>;
  refreshStats: () => Promise<void>;
  refreshAll: (silent?: boolean) => Promise<void>;
  createTask: (payload: CreateTaskPayload) => Promise<Task>;
  updateTask: (id: string, payload: UpdateTaskPayload) => Promise<Task>;
  updateTaskStatus: (id: string, status: TaskStatus, position?: number) => Promise<Task>;
  deleteTask: (id: string) => Promise<void>;
  recentlyCompletedId: string | null;
}

const TasksContext = createContext<TasksContextValue | null>(null);
const POLL_INTERVAL_MS = 15000;

export function TasksProvider({ children }: { children: ReactNode }) {
  const { user, token } = useAuth();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [isLoadingTasks, setIsLoadingTasks] = useState(false);
  const [isLoadingStats, setIsLoadingStats] = useState(false);
  const [realtimeStatus, setRealtimeStatus] = useState<SyncStatus>('synced');
  const [recentlyCompletedId, setRecentlyCompletedId] = useState<string | null>(null);

  const refreshTasks = useCallback(
    async (silent = false) => {
      if (!token) return;
      if (!silent) setIsLoadingTasks(true);
      try {
        const res = await tasksApi.list();
        setTasks(res.tasks);
        setCategories(res.categories);
        setRealtimeStatus('synced');
      } catch (err) {
        if (!navigator.onLine) {
          setRealtimeStatus('offline');
        }
        if (!silent) {
          toast.error(err instanceof Error ? err.message : 'Failed to load tasks');
        }
      } finally {
        if (!silent) setIsLoadingTasks(false);
      }
    },
    [token]
  );

  const refreshStats = useCallback(async () => {
    if (!token) return;
    setIsLoadingStats(true);
    try {
      const res = await tasksApi.stats();
      setStats(res.stats);
    } catch {
      // Non-fatal if background stats refresh fails
    } finally {
      setIsLoadingStats(false);
    }
  }, [token]);

  const refreshAll = useCallback(
    async (silent = false) => {
      if (!token) return;
      if (silent) setRealtimeStatus('syncing');
      await Promise.all([refreshTasks(silent), refreshStats()]);
      if (navigator.onLine) {
        setRealtimeStatus('synced');
      }
    },
    [token, refreshTasks, refreshStats]
  );

  // Initial load on auth
  useEffect(() => {
    if (!user || !token) {
      setTasks([]);
      setStats(null);
      setCategories([]);
      return;
    }

    refreshAll(false);
  }, [user, token, refreshAll]);

  // Database-backed live polling + tab-focus / reconnect sync (serverless-native)
  useEffect(() => {
    if (!user || !token) return;

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        refreshAll(true);
      }
    };

    const handleOnline = () => {
      setRealtimeStatus('syncing');
      refreshAll(true);
    };

    const handleOffline = () => {
      setRealtimeStatus('offline');
    };

    const pollTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        refreshAll(true);
      }
    }, POLL_INTERVAL_MS);

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.clearInterval(pollTimer);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [user, token, refreshAll]);

  const triggerCompletionAnimation = (id: string) => {
    setRecentlyCompletedId(id);
    window.setTimeout(() => {
      setRecentlyCompletedId((curr) => (curr === id ? null : curr));
    }, 900);
  };

  const createTask = useCallback(
    async (payload: CreateTaskPayload) => {
      const { task } = await tasksApi.create(payload);
      setTasks((prev) => {
        if (prev.some((t) => t.id === task.id)) return prev;
        return [task, ...prev];
      });
      setCategories((prev) =>
        prev.includes(task.category) ? prev : [...prev, task.category].sort()
      );
      if (task.status === 'COMPLETED') {
        triggerCompletionAnimation(task.id);
      }
      refreshStats();
      toast.success('Task created');
      return task;
    },
    [refreshStats]
  );

  const updateTask = useCallback(
    async (id: string, payload: UpdateTaskPayload) => {
      const prevTask = tasks.find((t) => t.id === id);
      const { task } = await tasksApi.update(id, payload);
      setTasks((prev) => {
        const next = prev.map((t) => (t.id === id ? task : t));
        setCategories(Array.from(new Set(next.map((t) => t.category))).sort());
        return next;
      });
      if (prevTask?.status !== 'COMPLETED' && task.status === 'COMPLETED') {
        triggerCompletionAnimation(task.id);
      }
      refreshStats();
      toast.success('Task updated');
      return task;
    },
    [tasks, refreshStats]
  );

  const updateTaskStatus = useCallback(
    async (id: string, status: TaskStatus, position?: number) => {
      const snapshot = tasks;
      const target = tasks.find((t) => t.id === id);
      const wasCompleted = target?.status === 'COMPLETED';

      setTasks((prev) =>
        prev.map((t) =>
          t.id === id
            ? {
                ...t,
                status,
                ...(position !== undefined ? { position } : {}),
                isOverdue:
                  status === 'COMPLETED'
                    ? false
                    : new Date(t.dueDate).getTime() < Date.now(),
                completedAt: status === 'COMPLETED' ? new Date().toISOString() : null,
              }
            : t
        )
      );

      try {
        const { task } = await tasksApi.updateStatus(id, status, position);
        setTasks((prev) => prev.map((t) => (t.id === id ? task : t)));
        if (!wasCompleted && status === 'COMPLETED') {
          triggerCompletionAnimation(id);
          toast.success('Task completed!');
        } else {
          toast.success(
            status === 'IN_PROGRESS'
              ? 'Moved to In Progress'
              : status === 'TODO'
              ? 'Moved to To Do'
              : 'Status updated'
          );
        }
        refreshStats();
        return task;
      } catch (err) {
        setTasks(snapshot);
        toast.error(err instanceof Error ? err.message : 'Failed to update task status');
        throw err;
      }
    },
    [tasks, refreshStats]
  );

  const deleteTask = useCallback(
    async (id: string) => {
      const snapshot = tasks;
      setTasks((prev) => prev.filter((t) => t.id !== id));
      try {
        await tasksApi.remove(id);
        refreshStats();
        toast.success('Task deleted');
      } catch (err) {
        setTasks(snapshot);
        toast.error(err instanceof Error ? err.message : 'Failed to delete task');
        throw err;
      }
    },
    [tasks, refreshStats]
  );

  const value = useMemo(
    () => ({
      tasks,
      categories,
      stats,
      isLoadingTasks,
      isLoadingStats,
      realtimeStatus,
      refreshTasks,
      refreshStats,
      refreshAll,
      createTask,
      updateTask,
      updateTaskStatus,
      deleteTask,
      recentlyCompletedId,
    }),
    [
      tasks,
      categories,
      stats,
      isLoadingTasks,
      isLoadingStats,
      realtimeStatus,
      refreshTasks,
      refreshStats,
      refreshAll,
      createTask,
      updateTask,
      updateTaskStatus,
      deleteTask,
      recentlyCompletedId,
    ]
  );

  return <TasksContext.Provider value={value}>{children}</TasksContext.Provider>;
}

export function useTasks() {
  const ctx = useContext(TasksContext);
  if (!ctx) throw new Error('useTasks must be used inside TasksProvider');
  return ctx;
}
