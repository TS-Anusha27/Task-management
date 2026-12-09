import type {
  CreateTaskPayload,
  DashboardStats,
  Task,
  TaskFilters,
  TaskStatus,
  UpdateTaskPayload,
  User,
} from '../types';

// Always use same-origin relative /api/* routes (proxied to :4000 in local Vite dev,
// and handled natively by Vercel Serverless Functions in production).
const API_BASE = '';
const TOKEN_KEY = 'cadence_auth_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export class ApiError extends Error {
  status: number;
  details?: Array<{ field: string; message: string }>;

  constructor(
    message: string,
    status: number,
    details?: Array<{ field: string; message: string }>
  ) {
    super(message);
    this.status = status;
    this.details = details;
    this.name = 'ApiError';
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers);
  headers.set('Content-Type', 'application/json');
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
    });
  } catch {
    throw new ApiError(
      'Unable to reach the server. Please check your internet connection and try again.',
      0
    );
  }

  const text = await response.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }

  if (!response.ok) {
    const fallbackMsg =
      response.status >= 500
        ? `Server error (HTTP ${response.status}). Check your database configuration or Vercel logs.`
        : `Request failed with status ${response.status}.`;
    const message = data?.error || fallbackMsg;
    if (response.status === 401 && token) {
      window.dispatchEvent(new CustomEvent('cadence:unauthorized'));
    }
    throw new ApiError(message, response.status, data?.details);
  }

  return data as T;
}

export const authApi = {
  register(payload: { name: string; email: string; password: string }) {
    return request<{ token: string; user: User }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  login(payload: { email: string; password: string }) {
    return request<{ token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  ensureDemoAccount() {
    return request<{ ok: boolean; seeded: boolean }>('/api/auth/demo-seed', {
      method: 'POST',
    });
  },
  getProfile() {
    return request<{ user: User }>('/api/auth/profile');
  },
  updateProfile(payload: {
    name?: string;
    currentPassword?: string;
    newPassword?: string;
  }) {
    return request<{ user: User }>('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
};

export const tasksApi = {
  list(filters?: Partial<TaskFilters>) {
    const params = new URLSearchParams();
    if (filters?.search) params.set('search', filters.search);
    if (filters?.status) params.set('status', filters.status);
    if (filters?.priority) params.set('priority', filters.priority);
    if (filters?.category && filters.category !== 'ALL') {
      params.set('category', filters.category);
    }
    if (filters?.overdueOnly) params.set('overdue', 'true');
    if (filters?.sortBy) params.set('sortBy', filters.sortBy);
    if (filters?.sortOrder) params.set('sortOrder', filters.sortOrder);

    const qs = params.toString();
    return request<{ tasks: Task[]; categories: string[] }>(
      `/api/tasks${qs ? `?${qs}` : ''}`
    );
  },
  stats() {
    return request<{ stats: DashboardStats }>('/api/tasks/stats');
  },
  getById(id: string) {
    return request<{ task: Task }>(`/api/tasks/${id}`);
  },
  create(payload: CreateTaskPayload) {
    return request<{ task: Task }>('/api/tasks', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  update(id: string, payload: UpdateTaskPayload) {
    return request<{ task: Task }>(`/api/tasks/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },
  updateStatus(id: string, status: TaskStatus, position?: number) {
    return request<{ task: Task }>(`/api/tasks/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, ...(position !== undefined ? { position } : {}) }),
    });
  },
  remove(id: string) {
    return request<{ message: string; id: string }>(`/api/tasks/${id}`, {
      method: 'DELETE',
    });
  },
};
