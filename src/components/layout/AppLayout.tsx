import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  CalendarDays,
  CheckSquare,
  Clock,
  Kanban,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Plus,
  Search,
  Sparkles,
  Sun,
  User as UserIcon,
  Wifi,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTasks } from '../../context/TasksContext';
import { useTaskUi } from '../../context/TaskUiContext';
import { useTheme } from '../../context/ThemeContext';
import { formatDueLabel } from '../../lib/formatters';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/tasks', label: 'All Tasks', icon: CheckSquare },
  { to: '/board', label: 'Kanban Board', icon: Kanban },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/profile', label: 'Profile & Settings', icon: UserIcon },
];

export function AppLayout() {
  const { user, logout } = useAuth();
  const { tasks, stats, realtimeStatus } = useTasks();
  const { openCreateModal, openSearchModal, openDetailDrawer } = useTaskUi();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [remindersOpen, setRemindersOpen] = useState(false);
  const reminderRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMobileNavOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (reminderRef.current && !reminderRef.current.contains(e.target as Node)) {
        setRemindersOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const urgentReminders = tasks
    .filter((t) => {
      if (t.status === 'COMPLETED') return false;
      const dueMs = new Date(t.dueDate).getTime();
      const in48h = Date.now() + 48 * 60 * 60 * 1000;
      return dueMs <= in48h;
    })
    .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime())
    .slice(0, 6);

  const initials = (user?.name || 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#0B1120] text-slate-200">
      {/* Brand Header */}
      <div className="flex items-center justify-between px-5 py-5">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-indigo-600 text-white shadow-lg shadow-indigo-500/30">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <span className="font-display text-lg font-bold tracking-tight text-white">
              Cadence
            </span>
            <p className="text-[10px] font-medium uppercase tracking-widest text-indigo-300/80">
              Workspace
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Quick Add CTA */}
      <div className="px-4 pb-4">
        <button
          type="button"
          onClick={() => {
            setMobileNavOpen(false);
            openCreateModal();
          }}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 transition hover:from-indigo-400 hover:to-violet-400 active:scale-[0.99]"
        >
          <Plus className="h-4 w-4" />
          Quick Add Task
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 space-y-1 px-3 py-2" aria-label="Main navigation">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `group flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                isActive
                  ? 'bg-indigo-500/15 text-white ring-1 ring-indigo-400/30'
                  : 'text-slate-400 hover:bg-white/5 hover:text-slate-100'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span className="flex items-center gap-3">
                  <Icon
                    className={`h-4 w-4 transition ${
                      isActive
                        ? 'text-indigo-400'
                        : 'text-slate-400 group-hover:text-slate-200'
                    }`}
                  />
                  {label}
                </span>
                {to === '/tasks' && stats && stats.pending > 0 && (
                  <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-indigo-200">
                    {stats.pending}
                  </span>
                )}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Bottom Summary & User Card */}
      <div className="space-y-3 border-t border-white/10 p-4">
        {stats && (
          <div className="rounded-xl bg-white/5 p-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Sprint Progress</span>
              <span className="font-semibold text-indigo-300">
                {stats.completionRate}%
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-400 to-violet-400 transition-all duration-500"
                style={{ width: `${stats.completionRate}%` }}
              />
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 rounded-xl bg-white/5 p-2.5">
          <button
            type="button"
            onClick={() => navigate('/profile')}
            className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-500/25 text-xs font-bold text-indigo-200 ring-1 ring-indigo-400/30">
              {initials}
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-white">
                {user?.name}
              </p>
              <p className="truncate text-[11px] text-slate-400">{user?.email}</p>
            </div>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-rose-300"
            aria-label="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Command Header */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-200/80 bg-white/85 px-4 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-950/80 sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="rounded-xl border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-900 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={openSearchModal}
              className="flex w-full max-w-md items-center justify-between gap-3 rounded-xl border border-slate-200/90 bg-slate-50/80 px-3.5 py-2 text-sm text-slate-500 transition hover:border-indigo-300 hover:bg-white dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-400 dark:hover:border-indigo-500/40"
            >
              <span className="flex items-center gap-2.5 truncate">
                <Search className="h-4 w-4 shrink-0 text-slate-400" />
                <span className="truncate">Search tasks, categories, tags...</span>
              </span>
              <kbd className="hidden rounded-md border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 sm:inline-block">
                Ctrl K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {/* Database-backed live sync indicator */}
            <div
              title={
                realtimeStatus === 'synced'
                  ? 'Database auto-sync active (every 15s & on focus)'
                  : realtimeStatus === 'syncing'
                  ? 'Syncing latest tasks...'
                  : 'Offline — reconnect to sync'
              }
              className="hidden items-center gap-1.5 rounded-full border border-slate-200/80 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400 sm:inline-flex"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  realtimeStatus === 'synced'
                    ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.7)]'
                    : realtimeStatus === 'syncing'
                    ? 'animate-pulse bg-indigo-500'
                    : 'bg-rose-500'
                }`}
              />
              <Wifi className="h-3 w-3" />
              <span>
                {realtimeStatus === 'synced'
                  ? 'Synced'
                  : realtimeStatus === 'syncing'
                  ? 'Syncing'
                  : 'Offline'}
              </span>
            </div>

            {/* Deadline Reminders Bell */}
            <div className="relative" ref={reminderRef}>
              <button
                type="button"
                onClick={() => setRemindersOpen((prev) => !prev)}
                className="relative rounded-xl border border-slate-200/80 bg-white p-2 text-slate-600 transition hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                aria-label="Deadline reminders"
              >
                <Bell className="h-4 w-4" />
                {urgentReminders.length > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                    {urgentReminders.length}
                  </span>
                )}
              </button>

              {remindersOpen && (
                <div className="absolute right-0 mt-2 w-80 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900 animate-fade-slide">
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                      Deadline Reminders
                    </span>
                    <span className="text-[11px] font-medium text-slate-400">
                      Next 48h & Overdue
                    </span>
                  </div>
                  <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
                    {urgentReminders.length === 0 ? (
                      <div className="px-4 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                        You're all caught up! No urgent deadlines.
                      </div>
                    ) : (
                      urgentReminders.map((task) => {
                        const due = formatDueLabel(task.dueDate, task.status);
                        return (
                          <button
                            key={task.id}
                            type="button"
                            onClick={() => {
                              setRemindersOpen(false);
                              openDetailDrawer(task);
                            }}
                            className="flex w-full items-start gap-2.5 px-4 py-3 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/70"
                          >
                            {task.isOverdue ? (
                              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                            ) : (
                              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                                {task.title}
                              </p>
                              <p
                                className={`mt-0.5 text-[11px] ${
                                  task.isOverdue
                                    ? 'font-semibold text-rose-600 dark:text-rose-400'
                                    : 'text-slate-500 dark:text-slate-400'
                                }`}
                              >
                                {due.text}
                              </p>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-xl border border-slate-200/80 bg-white p-2 text-slate-600 transition hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => openCreateModal()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white shadow-sm shadow-indigo-500/20 transition hover:bg-indigo-700 sm:px-3.5"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">New Task</span>
            </button>
          </div>
        </header>

        {/* Page Body */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

