import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, CheckSquare } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { PageResult, Task, TaskStatus } from '../types';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { EmptyState, PageLoader } from '../components/ui/Spinner';

const STATUS_OPTIONS: TaskStatus[] = ['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE'];

export const TasksPage: React.FC = () => {
  const { hasPermission, lastLiveEvent } = useAuth();
  const { showToast } = useToast();

  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [sort, setSort] = useState('dueDate,asc');
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const canStatus = hasPermission('TASK_STATUS');

  const fetchMyTasks = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        size: '20',
        sort,
      });
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      if (priorityFilter !== 'ALL') params.set('priority', priorityFilter);

      const res = await apiFetch<PageResult<Task>>(`/tasks/my?${params.toString()}`);
      setTasks(res.items);
      setTotalPages(Math.max(1, res.totalPages));
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to load tasks', 'error');
    } finally {
      setLoading(false);
    }
  }, [page, sort, search, statusFilter, priorityFilter, showToast]);

  useEffect(() => {
    fetchMyTasks();
  }, [fetchMyTasks]);

  useEffect(() => {
    if (lastLiveEvent && (lastLiveEvent.type === 'ready' || lastLiveEvent.resource === 'TASK')) {
      fetchMyTasks();
    }
  }, [lastLiveEvent, fetchMyTasks]);

  const handleStatusChange = async (taskId: number, status: TaskStatus) => {
    try {
      const updated = await apiFetch<Task>(`/tasks/${taskId}/status`, {
        method: 'PATCH',
        body: { status },
      });
      setTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)));
      showToast(`Status updated to ${status.replace('_', ' ')}`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to update status', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">My Assigned Tasks</h1>
        <p className="text-sm text-slate-500">
          Tasks assigned to you across active projects. Open a project to create tasks or comment.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
            placeholder="Search title, description, or project..."
            className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-1.5 text-sm"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(0);
          }}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white"
        >
          <option value="ALL">All Statuses</option>
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {s.replace('_', ' ')}
            </option>
          ))}
        </select>
        <select
          value={priorityFilter}
          onChange={(e) => {
            setPriorityFilter(e.target.value);
            setPage(0);
          }}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white"
        >
          <option value="ALL">All Priorities</option>
          <option value="HIGH">High</option>
          <option value="MEDIUM">Medium</option>
          <option value="LOW">Low</option>
        </select>
        <select
          value={sort}
          onChange={(e) => {
            setSort(e.target.value);
            setPage(0);
          }}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white"
        >
          <option value="dueDate,asc">Due Date</option>
          <option value="priority,desc">Priority</option>
          <option value="createdAt,desc">Newest</option>
        </select>
      </div>

      {loading ? (
        <PageLoader label="Loading your tasks..." />
      ) : tasks.length === 0 ? (
        <EmptyState
          icon={<CheckSquare className="w-6 h-6" />}
          title="No tasks found"
          description="Try adjusting your search or filter criteria."
        />
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Task</th>
                  <th className="px-4 py-3">Project</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Due Date</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tasks.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-medium text-slate-900">{t.title}</td>
                    <td className="px-4 py-3 text-xs">
                      <Link
                        to={`/projects/${t.project.id}`}
                        className="text-blue-600 hover:underline font-medium"
                      >
                        {t.project.name}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          t.priority === 'HIGH' ? 'rose' : t.priority === 'MEDIUM' ? 'sky' : 'neutral'
                        }
                      >
                        {t.priority}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{t.dueDate || '—'}</td>
                    <td className="px-4 py-3">
                      {canStatus ? (
                        <select
                          value={t.status}
                          onChange={(e) => handleStatusChange(t.id, e.target.value as TaskStatus)}
                          className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs"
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
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
              <span>
                Page {page + 1} of {totalPages}
              </span>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" disabled={page <= 0} onClick={() => setPage((p) => p - 1)}>
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page + 1 >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
