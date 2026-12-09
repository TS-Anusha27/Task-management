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
import { connectSocket, disconnectSocket } from '../lib/socket';
import type {
  CreateTaskPayload,
  DashboardStats,
  Task,
  TaskStatus,
  UpdateTaskPayload,
} from '../types';
import { useAuth } from './AuthContext';

export type RealtimeStatus = 'connected' | 'connecting' | 'polling';

interface TasksContextValue {
  tasks: Task[];
  categories: string[];
  stats: DashboardStats | null;
  isLoadingTasks: boolean;
  isLoadingStats: boolean;
  realtimeStatus: RealtimeStatus;
  refreshTasks: () => Promise<void>;
  refreshStats: () => Promise<void>;
  refreshAll: () => Promise<void>;
  createTask: (payload: CreateTaskPayload) => Promise<Task>;
  updateTask: (id: string, payload: UpdateTaskPayload) => Promise<Task>;
  updateTaskStatus: (id: string, status: TaskStatus, position?: number) => Promise<Task>;
  deleteTask: (id: string) => Promise<void>;
  recentlyCompletedId: string | null;
}

const TasksContext = createContext<TasksContextValue | null>(null);

export function TasksProvider({ children }: { children: ReactNode }) {
  const { user, token } = useAuth();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [isLoadingTasks, setIsLoadingTasks] = useState(false);
  const [isLoadingStats, setIsLoadingStats] = useState(false);
  const [realtimeStatus, setRealtimeStatus] = useState<RealtimeStatus>('connecting');
  const [recentlyCompletedId, setRecentlyCompletedId] = useState<string | null>(null);

  const refreshTasks = useCallback(async () => {
    if (!token) return;
    setIsLoadingTasks(true);
    try {
      const res = await tasksApi.list();
      setTasks(res.tasks);
      setCategories(res.categories);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load tasks');
    } finally {
      setIsLoadingTasks(false);
    }
  }, [token]);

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

  const refreshAll = useCallback(async () => {
    await Promise.all([refreshTasks(), refreshStats()]);
  }, [refreshTasks, refreshStats]);

  // Initial load on auth
  useEffect(() => {
    if (!user || !token) {
      setTasks([]);
      setStats(null);
      setCategories([]);
      disconnectSocket();
      return;
    }

    refreshAll();
  }, [user, token, refreshAll]);

  // Socket.IO real-time synchronization + fallback polling
  useEffect(() => {
    if (!user || !token) return;

    setRealtimeStatus('connecting');
    const socket = connectSocket(token);

    socket.on('connect', () => {
      setRealtimeStatus('connected');
    });

    socket.on('disconnect', () => {
      setRealtimeStatus('polling');
    });

    socket.on('connect_error', () => {
      setRealtimeStatus('polling');
    });

    const syncCategories = (nextTasks: Task[]) => {
      const cats = Array.from(new Set(nextTasks.map((t) => t.category))).sort();
      setCategories(cats);
    };

    socket.on('task:created', (incoming: Task) => {
      setTasks((prev) => {
        if (prev.some((t) => t.id === incoming.id)) return prev;
        const next = [incoming, ...prev];
        syncCategories(next);
        return next;
      });
      refreshStats();
    });

    const handleUpsert = (incoming: Task) => {
      setTasks((prev) => {
        const exists = prev.some((t) => t.id === incoming.id);
        const next = exists
          ? prev.map((t) => (t.id === incoming.id ? incoming : t))
          : [incoming, ...prev];
        syncCategories(next);
        return next;
      });
      refreshStats();
    };

    socket.on('task:updated', handleUpsert);
    socket.on('task:status_changed', handleUpsert);

    socket.on('task:deleted', ({ id }: { id: string }) => {
      setTasks((prev) => {
        const next = prev.filter((t) => t.id !== id);
        syncCategories(next);
        return next;
      });
      refreshStats();
    });

    // Reliable fallback polling when WebSocket is disconnected
    const fallbackTimer = window.setInterval(() => {
      if (!socket.connected) {
        refreshAll();
      }
    }, 20000);

    return () => {
      window.clearInterval(fallbackTimer);
      socket.off('connect');
      socket.off('disconnect');
      socket.off('connect_error');
      socket.off('task:created');
      socket.off('task:updated');
      socket.off('task:status_changed');
      socket.off('task:deleted');
      disconnectSocket();
    };
  }, [user, token, refreshAll, refreshStats]);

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

      // Optimistic update for snappy Kanban & checkbox UX
      setTasks((prev) =>
        prev.map((t) =>
          t.id === id
            ? {
                ...t,
                status,
                ...(position !== undefined ? { position } : {}),
                isOverdue: status === 'COMPLETED' ? false : new Date(t.dueDate).getTime() < Date.now(),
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

