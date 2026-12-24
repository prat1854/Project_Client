import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FolderKanban,
  ListTodo,
  AlertTriangle,
  Clock,
  CheckCircle2,
  ArrowUpRight,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { DashboardData, PageResult, Task } from '../types';
import { useAuth } from '../context/AuthContext';
import { PageLoader } from '../components/ui/Spinner';
import { Badge } from '../components/ui/Badge';

const PRIORITY_BADGE: Record<string, 'neutral' | 'sky' | 'rose'> = {
  LOW: 'neutral',
  MEDIUM: 'sky',
  HIGH: 'rose',
};

export const DashboardPage: React.FC = () => {
  const { user, hasPermission, lastLiveEvent } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [myTasks, setMyTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [dash, tasksRes] = await Promise.all([
        apiFetch<DashboardData>('/dashboard'),
        hasPermission('TASK_VIEW')
          ? apiFetch<PageResult<Task>>('/tasks/my?page=0&size=10')
          : Promise.resolve({ items: [], page: 0, size: 10, totalItems: 0, totalPages: 0 }),
      ]);
      setData(dash);
      setMyTasks(tasksRes.items);
      setError('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  }, [hasPermission]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (
      lastLiveEvent &&
      (lastLiveEvent.type === 'ready' ||
        lastLiveEvent.resource === 'PROJECT' ||
        lastLiveEvent.resource === 'TASK')
    ) {
      load();
    }
  }, [lastLiveEvent, load]);

  if (loading) return <PageLoader label="Loading dashboard..." />;

  if (error || !data) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
        {error || 'Unable to load dashboard data.'}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Welcome back, {user?.fullName.split(' ')[0]}
          </h1>
          <p className="text-sm text-slate-500">
            Overview of your projects, tasks, and upcoming deadlines.
          </p>
        </div>
        {hasPermission('PROJECT_VIEW') && (
          <Link
            to="/projects"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:text-blue-700"
          >
            View all projects <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        )}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Projects</span>
            <div className="rounded-lg p-1.5 bg-blue-50">
              <FolderKanban className="w-4 h-4 text-blue-600" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {data.projects ? data.projects.total : '—'}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {data.projects ? `${data.projects.byStatus.ACTIVE} active` : 'No access'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Total Tasks</span>
            <div className="rounded-lg p-1.5 bg-slate-100">
              <ListTodo className="w-4 h-4 text-slate-600" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {data.tasks ? data.tasks.total : '—'}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {data.tasks ? `${data.tasks.open} open` : 'No access'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Overdue Tasks</span>
            <div className="rounded-lg p-1.5 bg-rose-50">
              <AlertTriangle className="w-4 h-4 text-rose-600" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold text-rose-600">
            {data.tasks ? data.tasks.overdue : '—'}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {data.myTasks ? `${data.myTasks.overdue} assigned to you` : ''}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Due Soon (7d)</span>
            <div className="rounded-lg p-1.5 bg-amber-50">
              <Clock className="w-4 h-4 text-amber-600" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold text-amber-600">
            {data.tasks ? data.tasks.dueSoon : '—'}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {data.myTasks ? `${data.myTasks.dueSoon} assigned to you` : ''}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Completed</span>
            <div className="rounded-lg p-1.5 bg-emerald-50">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-600">
            {data.tasks ? data.tasks.byStatus.DONE : '—'}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {data.myTasks ? `${data.myTasks.byStatus.DONE} yours done` : ''}
          </p>
        </div>
      </div>

      {/* My Tasks List */}
      {hasPermission('TASK_VIEW') && (
        <div className="rounded-xl border border-slate-200 bg-white shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-900">
              My Assigned Tasks ({myTasks.length})
            </h2>
            <Link to="/tasks" className="text-xs font-medium text-blue-600 hover:text-blue-700">
              Open My Tasks
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {myTasks.length === 0 ? (
              <p className="p-6 text-center text-sm text-slate-500">No open tasks assigned to you.</p>
            ) : (
              myTasks.map((t) => (
                <div
                  key={t.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-5 py-3 hover:bg-slate-50/70"
                >
                  <div className="min-w-0">
                    <Link
                      to={`/projects/${t.project.id}`}
                      className="text-sm font-semibold text-slate-900 hover:text-blue-600"
                    >
                      {t.title}
                    </Link>
                    <p className="text-xs text-slate-500">
                      {t.project.name}
                      {t.dueDate ? ` · Due ${t.dueDate}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge variant={PRIORITY_BADGE[t.priority] || 'neutral'}>{t.priority}</Badge>
                    <Badge variant="indigo">{t.status.replace('_', ' ')}</Badge>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
