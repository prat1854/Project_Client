import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  FolderKanban,
  ListTodo,
  Clock,
  CheckCircle2,
  Activity,
  ArrowUpRight,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { DashboardData } from '../types';
import { useAuth } from '../context/AuthContext';
import { PageLoader } from '../components/ui/Spinner';
import { Avatar } from '../components/ui/Avatar';
import { Badge } from '../components/ui/Badge';

const STATUS_BADGE: Record<string, 'indigo' | 'emerald' | 'amber' | 'neutral'> = {
  ACTIVE: 'emerald',
  PLANNING: 'indigo',
  ON_HOLD: 'amber',
  COMPLETED: 'neutral',
};

export const DashboardPage: React.FC = () => {
  const { user, hasPermission } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch<DashboardData>('/dashboard')
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load dashboard'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <PageLoader label="Loading workspace overview..." />;

  if (error || !data) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
        {error || 'Unable to load dashboard data.'}
      </div>
    );
  }

  const kpis = [
    {
      label: 'Total Users',
      value: data.stats.totalUsers,
      sub: `${data.stats.activeUsers} active`,
      icon: <Users className="w-4 h-4 text-indigo-600" />,
      bg: 'bg-indigo-50',
    },
    {
      label: 'Active Projects',
      value: data.stats.activeProjects,
      sub: `${data.stats.totalProjects} total`,
      icon: <FolderKanban className="w-4 h-4 text-sky-600" />,
      bg: 'bg-sky-50',
    },
    {
      label: 'Total Tasks',
      value: data.stats.totalTasks,
      sub: 'Across active projects',
      icon: <ListTodo className="w-4 h-4 text-slate-600" />,
      bg: 'bg-slate-100',
    },
    {
      label: 'Pending Tasks',
      value: data.stats.pendingTasks,
      sub: 'To do & in progress',
      icon: <Clock className="w-4 h-4 text-amber-600" />,
      bg: 'bg-amber-50',
    },
    {
      label: 'Completed Tasks',
      value: data.stats.completedTasks,
      sub:
        data.stats.totalTasks > 0
          ? `${Math.round((data.stats.completedTasks / data.stats.totalTasks) * 100)}% completion`
          : '0% completion',
      icon: <CheckCircle2 className="w-4 h-4 text-emerald-600" />,
      bg: 'bg-emerald-50',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Welcome back, {user?.name.split(' ')[0]}
          </h1>
          <p className="text-sm text-slate-500">
            Here is what is happening across your organization today.
          </p>
        </div>
        {hasPermission('projects', 'view') && (
          <Link
            to="/projects"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:text-indigo-700"
          >
            View all projects <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        )}
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {kpis.map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">{kpi.label}</span>
              <div className={`rounded-lg p-1.5 ${kpi.bg}`}>{kpi.icon}</div>
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900">{kpi.value}</p>
            <p className="mt-0.5 text-xs text-slate-500">{kpi.sub}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Projects Overview */}
        <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-900">Active Projects Overview</h2>
            {hasPermission('tasks', 'view') && (
              <Link
                to="/tasks"
                className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
              >
                Open Task Board
              </Link>
            )}
          </div>
          <div className="divide-y divide-slate-100">
            {data.projectsOverview.length === 0 ? (
              <p className="p-6 text-center text-sm text-slate-500">No active projects yet.</p>
            ) : (
              data.projectsOverview.map((proj) => (
                <div
                  key={proj.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                        {proj.key}
                      </span>
                      <Link
                        to={`/projects/${proj.id}`}
                        className="truncate text-sm font-semibold text-slate-900 hover:text-indigo-600"
                      >
                        {proj.name}
                      </Link>
                      <Badge variant={STATUS_BADGE[proj.status] || 'neutral'}>
                        {proj.status.replace('_', ' ')}
                      </Badge>
                    </div>
                    <div className="mt-1 flex items-center gap-3 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Avatar name={proj.owner.name} color={proj.owner.avatarColor} size="xs" />
                        {proj.owner.name}
                      </span>
                      <span>·</span>
                      <span>{proj.memberCount} members</span>
                      <span>·</span>
                      <span>
                        {proj.completedTasks}/{proj.totalTasks} tasks done
                      </span>
                    </div>
                  </div>
                  <div className="w-full sm:w-36 shrink-0">
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-slate-500">Progress</span>
                      <span className="font-semibold text-slate-800">{proj.progress}%</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-indigo-600 transition-all"
                        style={{ width: `${proj.progress}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent Activities */}
        <div className="rounded-xl border border-slate-200 bg-white shadow-2xs">
          <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-3.5">
            <Activity className="w-4 h-4 text-slate-500" />
            <h2 className="text-sm font-semibold text-slate-900">Recent Activities</h2>
          </div>
          <div className="divide-y divide-slate-100 max-h-[380px] overflow-y-auto">
            {data.recentActivities.length === 0 ? (
              <p className="p-6 text-center text-sm text-slate-500">No recent activity.</p>
            ) : (
              data.recentActivities.map((act) => (
                <div key={act.id} className="flex items-start gap-3 px-4 py-3">
                  <Avatar name={act.actor.name} color={act.actor.avatarColor} size="xs" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-slate-800 leading-snug">
                      <span className="font-semibold">{act.actor.name}</span>{' '}
                      <span className="text-slate-600">{act.details}</span>
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {new Date(act.createdAt).toLocaleString()}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
