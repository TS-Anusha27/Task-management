export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH';
export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'COMPLETED';

export interface User {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  updatedAt?: string;
  taskCount?: number;
}

export interface Task {
  id: string;
  userId: string;
  title: string;
  description: string;
  category: string;
  priority: TaskPriority;
  status: TaskStatus;
  startDate: string | null;
  dueDate: string;
  tags: string[];
  position: number;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  isOverdue: boolean;
}

export interface WeeklyActivityPoint {
  date: string;
  label: string;
  created: number;
  completed: number;
}

export interface CategoryBreakdownItem {
  category: string;
  total: number;
  completed: number;
}

export interface DashboardStats {
  total: number;
  completed: number;
  pending: number;
  todo: number;
  inProgress: number;
  overdue: number;
  dueToday: number;
  dueSoon: number;
  completionRate: number;
  priorityBreakdown: {
    LOW: number;
    MEDIUM: number;
    HIGH: number;
  };
  categoryBreakdown: CategoryBreakdownItem[];
  weeklyActivity: WeeklyActivityPoint[];
  recentTasks: Task[];
  upcomingDeadlines: Task[];
  overdueTasks: Task[];
}

export interface TaskFilters {
  search: string;
  status: '' | TaskStatus;
  priority: '' | TaskPriority;
  category: string;
  overdueOnly: boolean;
  sortBy: 'dueDate' | 'createdAt' | 'priority';
  sortOrder: 'asc' | 'desc';
}

export interface CreateTaskPayload {
  title: string;
  description: string;
  category: string;
  priority: TaskPriority;
  status: TaskStatus;
  startDate?: string | null;
  dueDate: string;
  tags: string[];
}

export type UpdateTaskPayload = Partial<CreateTaskPayload> & {
  position?: number;
};

