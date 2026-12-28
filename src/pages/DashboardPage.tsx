import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FolderKanban,
  ListTodo,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Plus,
  CalendarOff,
  LogIn,
  LogOut,
  ArrowUpRight,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { AttendanceRecord, DashboardData, PageResult, Task, TaskStatus } from '../types';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { PageLoader } from '../components/ui/Spinner';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';

const PRIORITY_BADGE: Record<string, 'neutral' | 'sky' | 'rose'> = {
  LOW: 'neutral',
  MEDIUM: 'sky',
  HIGH: 'rose',
};

const STATUS_OPTIONS: TaskStatus[] = ['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE'];

export const DashboardPage: React.FC = () => {
  const { user, hasPermission, lastLiveEvent } = useAuth();
  const { showToast } = useToast();
  const [data, setData] = useState<DashboardData | null>(null);
  const [myTasks, setMyTasks] = useState<Task[]>([]);
  const [todayAtt, setTodayAtt] = useState<AttendanceRecord | null>(null);
  const [workMode, setWorkMode] = useState<'OFFICE' | 'HOME'>('OFFICE');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [punching, setPunching] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const canStatus = hasPermission('TASK_STATUS');

  const load = useCallback(async () => {
    try {
      const [dash, tasksRes, attRes] = await Promise.all([
        apiFetch<DashboardData>('/dashboard'),
        hasPermission('TASK_VIEW')
          ? apiFetch<PageResult<Task>>('/tasks/my?page=0&size=10')
          : Promise.resolve({ items: [], page: 0, size: 10, totalItems: 0, totalPages: 0 }),
        apiFetch<AttendanceRecord | null>('/attendance/today').catch(() => null),
      ]);
      setData(dash);
      setMyTasks(tasksRes.items);
      setTodayAtt(attRes);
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
    if (!todayAtt?.checkInAt || todayAtt.checkOutAt) return;
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, [todayAtt?.checkInAt, todayAtt?.checkOutAt]);

  useEffect(() => {
    if (
      lastLiveEvent &&
      (lastLiveEvent.type === 'ready' ||
        lastLiveEvent.resource === 'PROJECT' ||
        lastLiveEvent.resource === 'TASK' ||
        lastLiveEvent.resource === 'ATTENDANCE')
    ) {
      load();
    }
  }, [lastLiveEvent, load]);

  const handleQuickPunch = async (action: 'in' | 'out') => {
    setPunching(true);
    try {
      if (action === 'in') {
        await apiFetch('/attendance/check-in', { method: 'POST', body: { workMode } });
        showToast(`Checked in (${workMode === 'HOME' ? 'Work From Home' : 'Office'})`);
      } else {
        await apiFetch('/attendance/check-out', { method: 'POST' });
        showToast('Checked out for today');
      }
      load();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Attendance action failed', 'error');
    } finally {
      setPunching(false);
    }
  };

  const handleInlineTaskStatus = async (taskId: number, nextStatus: TaskStatus) => {
    const prev = myTasks;
    setMyTasks((list) => list.map((t) => (t.id === taskId ? { ...t, status: nextStatus } : t)));
    try {
      const updated = await apiFetch<Task>(`/tasks/${taskId}/status`, {
        method: 'PATCH',
        body: { status: nextStatus },
      });
      setMyTasks((list) => list.map((t) => (t.id === taskId ? updated : t)));
      showToast(`Task moved to ${nextStatus.replace('_', ' ')}`);
    } catch (err: unknown) {
      setMyTasks(prev);
      showToast(err instanceof Error ? err.message : 'Failed to update status', 'error');
    }
  };

  if (loading) return <PageLoader label="Loading dashboard..." variant="cards" />;

  if (error || !data) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
        {error || 'Unable to load dashboard data.'}
      </div>
    );
  }

  const totalTasks = data.tasks?.total ?? 0;
  const doneTasks = data.tasks?.byStatus.DONE ?? 0;
  const completionPct = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;

  const formatElapsed = (startIso: string) => {
    const secs = Math.max(0, Math.floor((nowMs - new Date(startIso).getTime()) / 1000));
    const h = String(Math.floor(secs / 3600)).padStart(2, '0');
    const m = String(Math.floor((secs % 3600) / 60)).padStart(2, '0');
    const s = String(secs % 60).padStart(2, '0');
    return `${h}:${m}:${s}`;
  };

  return (
    <div className="space-y-6 animate-tab-enter">
      {/* Header & Quick Shortcuts */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Welcome back, {user?.fullName.split(' ')[0]}
          </h1>
          <p className="text-sm text-slate-500">
            Overview of your projects, tasks, and daily shift status.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasPermission('PROJECT_CREATE') && (
            <Link to="/projects">
              <Button size="sm" className="bg-blue-600 hover:bg-blue-700">
                <Plus className="w-3.5 h-3.5" /> New Project
              </Button>
            </Link>
          )}
          <Link to="/leaves">
            <Button size="sm" variant="secondary">
              <CalendarOff className="w-3.5 h-3.5" /> Apply Leave
            </Button>
          </Link>
        </div>
      </div>

      {/* Clickable KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <Link
          to={hasPermission('PROJECT_VIEW') ? '/projects' : '/dashboard'}
          className="group rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm hover:shadow-md hover:border-blue-300/80 transition-all duration-200"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Projects</span>
            <div className="rounded-lg p-1.5 bg-blue-50 text-blue-600 group-hover:bg-blue-100 transition-colors">
              <FolderKanban className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {data.projects ? data.projects.total : '—'}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 flex items-center justify-between">
            <span>{data.projects ? `${data.projects.byStatus.ACTIVE} active` : 'No access'}</span>
            <ArrowUpRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 text-blue-600 transition-opacity" />
          </p>
        </Link>

        <Link
          to={hasPermission('TASK_VIEW') ? '/tasks/my' : '/dashboard'}
          className="group rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm hover:shadow-md hover:border-slate-300 transition-all duration-200"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Total Tasks</span>
            <div className="rounded-lg p-1.5 bg-slate-100 text-slate-600">
              <ListTodo className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {data.tasks ? data.tasks.total : '—'}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 flex items-center justify-between">
            <span>{data.tasks ? `${data.tasks.open} open` : 'No access'}</span>
            <ArrowUpRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 text-slate-500 transition-opacity" />
          </p>
        </Link>

        <Link
          to={hasPermission('TASK_VIEW') ? '/tasks/my?filter=overdue' : '/dashboard'}
          className="group rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm hover:shadow-md hover:border-rose-300/80 transition-all duration-200"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Overdue Tasks</span>
            <div className="rounded-lg p-1.5 bg-rose-50 text-rose-600">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold text-rose-600 tabular-nums">
            {data.tasks ? data.tasks.overdue : '—'}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 flex items-center justify-between">
            <span>{data.myTasks ? `${data.myTasks.overdue} assigned to you` : '—'}</span>
            <ArrowUpRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 text-rose-600 transition-opacity" />
          </p>
        </Link>

        <Link
          to={hasPermission('TASK_VIEW') ? '/tasks/my?filter=dueSoon' : '/dashboard'}
          className="group rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm hover:shadow-md hover:border-amber-300/80 transition-all duration-200"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Due Soon (7d)</span>
            <div className="rounded-lg p-1.5 bg-amber-50 text-amber-600">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold text-amber-600 tabular-nums">
            {data.tasks ? data.tasks.dueSoon : '—'}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 flex items-center justify-between">
            <span>{data.myTasks ? `${data.myTasks.dueSoon} assigned to you` : '—'}</span>
            <ArrowUpRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 text-amber-600 transition-opacity" />
          </p>
        </Link>

        <Link
          to={hasPermission('TASK_VIEW') ? '/tasks/my?status=DONE' : '/dashboard'}
          className="group rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm hover:shadow-md hover:border-emerald-300/80 transition-all duration-200"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Completed</span>
            <div className="rounded-lg p-1.5 bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-600 tabular-nums">
            {data.tasks ? data.tasks.byStatus.DONE : '—'}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 flex items-center justify-between">
            <span>{data.myTasks ? `${data.myTasks.byStatus.DONE} yours done` : '—'}</span>
            <ArrowUpRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 text-emerald-600 transition-opacity" />
          </p>
        </Link>
      </div>

      {/* Quick Attendance Widget + Task Progress Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">Today&apos;s Shift &amp; Live Timer</h2>
              <Link to="/attendance" className="text-xs font-medium text-blue-600 hover:underline">
                Attendance →
              </Link>
            </div>
            {todayAtt?.checkInAt && !todayAtt.checkOutAt ? (
              <div className="mt-2 flex items-baseline justify-between">
                <span className="text-2xl font-bold font-mono tabular-nums text-emerald-600">
                  {formatElapsed(todayAtt.checkInAt)}
                </span>
                <Badge variant="emerald">Checked In</Badge>
              </div>
            ) : (
              <p className="text-xs text-slate-500 mt-1.5">
                {!todayAtt
                  ? 'You have not checked in yet today.'
                  : `Completed · ${todayAtt.workedMinutes !== null ? `${(todayAtt.workedMinutes / 60).toFixed(1)}h worked` : ''}`}
              </p>
            )}
          </div>
          <div className="space-y-2.5">
            {!todayAtt && (
              <div className="grid grid-cols-2 rounded-lg bg-slate-100 p-0.5 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => setWorkMode('OFFICE')}
                  className={`rounded-md py-1 transition-colors cursor-pointer ${
                    workMode === 'OFFICE' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                  }`}
                >
                  Office
                </button>
                <button
                  type="button"
                  onClick={() => setWorkMode('HOME')}
                  className={`rounded-md py-1 transition-colors cursor-pointer ${
                    workMode === 'HOME' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                  }`}
                >
                  Work From Home
                </button>
              </div>
            )}
            {!todayAtt ? (
              <Button
                onClick={() => handleQuickPunch('in')}
                loading={punching}
                className="w-full bg-emerald-600 hover:bg-emerald-700"
              >
                <LogIn className="w-4 h-4" /> Quick Check In
              </Button>
            ) : !todayAtt.checkOutAt ? (
              <Button
                onClick={() => handleQuickPunch('out')}
                loading={punching}
                variant="danger"
                className="w-full"
              >
                <LogOut className="w-4 h-4" /> Quick Check Out
              </Button>
            ) : (
              <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-medium text-emerald-700 text-center">
                Shift completed for today
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-2 rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Task Completion &amp; Distribution</h2>
              <p className="text-xs text-slate-500">Overall progress across visible workspace tasks</p>
            </div>
            <span className="text-sm font-bold text-slate-900 tabular-nums">{completionPct}%</span>
          </div>

          <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden flex">
            {totalTasks > 0 && (
              <>
                <div
                  className="bg-emerald-500 transition-all duration-300"
                  style={{ width: `${(data.tasks!.byStatus.DONE / totalTasks) * 100}%` }}
                  title={`Done: ${data.tasks!.byStatus.DONE}`}
                />
                <div
                  className="bg-indigo-500 transition-all duration-300"
                  style={{ width: `${(data.tasks!.byStatus.IN_REVIEW / totalTasks) * 100}%` }}
                  title={`In Review: ${data.tasks!.byStatus.IN_REVIEW}`}
                />
                <div
                  className="bg-blue-500 transition-all duration-300"
                  style={{ width: `${(data.tasks!.byStatus.IN_PROGRESS / totalTasks) * 100}%` }}
                  title={`In Progress: ${data.tasks!.byStatus.IN_PROGRESS}`}
                />
                <div
                  className="bg-slate-300 transition-all duration-300"
                  style={{ width: `${(data.tasks!.byStatus.TODO / totalTasks) * 100}%` }}
                  title={`To Do: ${data.tasks!.byStatus.TODO}`}
                />
              </>
            )}
          </div>

          {data.tasks && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs pt-1">
              {[
                { status: 'TODO', label: 'To Do', dot: 'bg-slate-400', count: data.tasks.byStatus.TODO },
                { status: 'IN_PROGRESS', label: 'In Progress', dot: 'bg-blue-500', count: data.tasks.byStatus.IN_PROGRESS },
                { status: 'IN_REVIEW', label: 'In Review', dot: 'bg-indigo-500', count: data.tasks.byStatus.IN_REVIEW },
                { status: 'DONE', label: 'Done', dot: 'bg-emerald-500', count: data.tasks.byStatus.DONE },
              ].map((seg) => (
                <Link
                  key={seg.status}
                  to={hasPermission('TASK_VIEW') ? `/tasks/my?status=${seg.status}` : '/dashboard'}
                  className="flex items-center gap-2 rounded-lg border border-slate-200/70 bg-slate-50/70 hover:bg-slate-100 px-2.5 py-1.5 transition-colors"
                >
                  <span className={`h-2.5 w-2.5 rounded-full ${seg.dot}`} />
                  <span className="text-slate-600">{seg.label}:</span>
                  <span className="font-semibold text-slate-900 tabular-nums ml-auto">{seg.count}</span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* My Tasks List */}
      {hasPermission('TASK_VIEW') && (
        <div className="rounded-xl border border-slate-200/80 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-900">
              My Assigned Tasks ({myTasks.length})
            </h2>
            <Link to="/tasks/my" className="text-xs font-medium text-blue-600 hover:text-blue-700">
              Open My Tasks →
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {myTasks.length === 0 ? (
              <p className="p-6 text-center text-sm text-slate-500">No open tasks assigned to you.</p>
            ) : (
              myTasks.map((t) => (
                <div
                  key={t.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-5 py-3 hover:bg-slate-50/70 transition-colors"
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
                    {canStatus ? (
                      <select
                        value={t.status}
                        onChange={(e) => handleInlineTaskStatus(t.id, e.target.value as TaskStatus)}
                        className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-blue-300 cursor-pointer"
                      >
                        {STATUS_OPTIONS.map((s) => (
                          <option key={s} value={s}>
                            {s.replace('_', ' ')}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <Badge variant="indigo">{t.status.replace('_', ' ')}</Badge>
                    )}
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
