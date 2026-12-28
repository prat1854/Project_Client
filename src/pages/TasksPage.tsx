import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, CheckSquare, X, LayoutGrid, List } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { PageResult, Task, TaskStatus } from '../types';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { EmptyState, PageLoader } from '../components/ui/Spinner';
import { TaskKanbanBoard } from '../components/tasks/TaskKanbanBoard';
import { TaskDetailDrawer } from '../components/tasks/TaskDetailDrawer';

const STATUS_OPTIONS: TaskStatus[] = ['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE'];

export const TasksPage: React.FC = () => {
  const { hasPermission, lastLiveEvent } = useAuth();
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();

  const [tasks, setTasks] = useState<Task[]>([]);
  const [viewMode, setViewMode] = useState<'list' | 'board'>('list');
  const [detailTask, setDetailTask] = useState<Task | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(() => searchParams.get('status') || 'ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [quickFilter, setQuickFilter] = useState<'all' | 'overdue' | 'high' | 'dueSoon'>(() => {
    const f = searchParams.get('filter');
    return f === 'overdue' || f === 'dueSoon' || f === 'high' ? f : 'all';
  });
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
    const prev = tasks;
    setTasks((list) => list.map((t) => (t.id === taskId ? { ...t, status } : t)));
    try {
      const updated = await apiFetch<Task>(`/tasks/${taskId}/status`, {
        method: 'PATCH',
        body: { status },
      });
      setTasks((list) => list.map((t) => (t.id === taskId ? updated : t)));
      if (detailTask?.id === taskId) setDetailTask(updated);
      showToast(`Status updated to ${status.replace('_', ' ')}`);
    } catch (err: unknown) {
      setTasks(prev);
      showToast(err instanceof Error ? err.message : 'Failed to update status', 'error');
    }
  };

  const visibleTasks = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    const soon = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
    return tasks.filter((t) => {
      if (quickFilter === 'overdue') {
        return Boolean(t.dueDate && t.dueDate < today && t.status !== 'DONE');
      }
      if (quickFilter === 'dueSoon') {
        return Boolean(t.dueDate && t.dueDate >= today && t.dueDate <= soon && t.status !== 'DONE');
      }
      if (quickFilter === 'high') {
        return t.priority === 'HIGH';
      }
      return true;
    });
  }, [tasks, quickFilter]);

  return (
    <div className="space-y-5 animate-tab-enter">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">My Assigned Tasks</h1>
          <p className="text-sm text-slate-500">
            Tasks assigned to you across active projects. Click any task to open its detail drawer.
          </p>
        </div>
        <div className="flex items-center rounded-lg border border-slate-200 bg-white p-0.5 w-fit">
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
              viewMode === 'list' ? 'bg-blue-600 text-white' : 'text-slate-600'
            }`}
          >
            <List className="w-3.5 h-3.5" /> List
          </button>
          <button
            type="button"
            onClick={() => setViewMode('board')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
              viewMode === 'board' ? 'bg-blue-600 text-white' : 'text-slate-600'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" /> Board
          </button>
        </div>
      </div>

      {/* Interactive Quick Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            ['all', 'All'],
            ['overdue', 'Overdue'],
            ['high', 'High Priority'],
            ['dueSoon', 'Due Soon (7d)'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setQuickFilter(key)}
            className={`rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
              quickFilter === key
                ? 'bg-blue-600 text-white shadow-2xs'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="flex flex-col sm:flex-row gap-3 rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-sm">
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
            className="w-full rounded-lg border border-slate-300 pl-9 pr-8 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setPage(0);
              }}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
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
        <PageLoader label="Loading your tasks..." variant="table" />
      ) : visibleTasks.length === 0 ? (
        <EmptyState
          icon={<CheckSquare className="w-6 h-6" />}
          title="No tasks found"
          description="Try adjusting your search or filter criteria."
          action={
            (search || quickFilter !== 'all' || statusFilter !== 'ALL' || priorityFilter !== 'ALL') && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setSearch('');
                  setQuickFilter('all');
                  setStatusFilter('ALL');
                  setPriorityFilter('ALL');
                  setPage(0);
                }}
              >
                Reset Filters
              </Button>
            )
          }
        />
      ) : viewMode === 'board' ? (
        <TaskKanbanBoard
          tasks={visibleTasks}
          canChangeStatus={() => canStatus}
          onStatusChange={handleStatusChange}
          onCardClick={setDetailTask}
          showProjectName
        />
      ) : (
        <div className="rounded-xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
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
                {visibleTasks.map((t) => (
                  <tr
                    key={t.id}
                    onClick={() => setDetailTask(t)}
                    className="hover:bg-slate-50/70 cursor-pointer"
                  >
                    <td className="px-4 py-3 font-medium text-slate-900">{t.title}</td>
                    <td className="px-4 py-3 text-xs" onClick={(e) => e.stopPropagation()}>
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
                    <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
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

      <TaskDetailDrawer
        task={detailTask}
        onClose={() => setDetailTask(null)}
        canChangeStatus={canStatus}
        mentionCandidates={detailTask?.assignee ? [detailTask.assignee] : []}
        onStatusChange={handleStatusChange}
      />
    </div>
  );
};
