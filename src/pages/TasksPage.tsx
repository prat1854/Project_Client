import React, { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  Search,
  LayoutGrid,
  List,
  MessageSquare,
  Calendar,
  Pencil,
  Trash2,
  Send,
  CheckSquare,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { Project, ProjectMemberUser, Task, TaskPriority, TaskStatus } from '../types';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Avatar } from '../components/ui/Avatar';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState, PageLoader } from '../components/ui/Spinner';

const STATUS_COLUMNS: Array<{ id: TaskStatus; label: string; badge: 'neutral' | 'indigo' | 'amber' | 'emerald' }> = [
  { id: 'TODO', label: 'To Do', badge: 'neutral' },
  { id: 'IN_PROGRESS', label: 'In Progress', badge: 'indigo' },
  { id: 'IN_REVIEW', label: 'In Review', badge: 'amber' },
  { id: 'DONE', label: 'Done', badge: 'emerald' },
];

const PRIORITY_BADGE: Record<TaskPriority, 'neutral' | 'sky' | 'amber' | 'rose'> = {
  LOW: 'neutral',
  MEDIUM: 'sky',
  HIGH: 'amber',
  URGENT: 'rose',
};

export const TasksPage: React.FC = () => {
  const { hasPermission } = useAuth();
  const { showToast } = useToast();

  const [tasks, setTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [userOptions, setUserOptions] = useState<ProjectMemberUser[]>([]);
  const [loading, setLoading] = useState(true);

  const [viewMode, setViewMode] = useState<'board' | 'list'>('board');
  const [search, setSearch] = useState('');
  const [projectFilter, setProjectFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('ALL');

  // Create / Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [projectId, setProjectId] = useState('');
  const [status, setStatus] = useState<TaskStatus>('TODO');
  const [priority, setPriority] = useState<TaskPriority>('MEDIUM');
  const [progress, setProgress] = useState(0);
  const [dueDate, setDueDate] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  // Task Detail & Comments Modal
  const [detailTask, setDetailTask] = useState<Task | null>(null);
  const [commentText, setCommentText] = useState('');
  const [postingComment, setPostingComment] = useState(false);

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null);
  const [deleting, setDeleting] = useState(false);

  const canCreate = hasPermission('tasks', 'create');
  const canEdit = hasPermission('tasks', 'edit');
  const canDelete = hasPermission('tasks', 'delete');
  const canAssign = hasPermission('tasks', 'assign');

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (projectFilter) params.set('projectId', projectFilter);
      if (priorityFilter !== 'ALL') params.set('priority', priorityFilter);

      const res = await apiFetch<{ tasks: Task[] }>(`/tasks?${params.toString()}`);
      setTasks(res.tasks);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to load tasks', 'error');
    } finally {
      setLoading(false);
    }
  }, [search, projectFilter, priorityFilter, showToast]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  useEffect(() => {
    apiFetch<{ projects: Project[] }>('/projects?archived=false')
      .then((res) => setProjects(res.projects))
      .catch(() => {});
    apiFetch<{ users: ProjectMemberUser[] }>('/users/options')
      .then((res) => setUserOptions(res.users))
      .catch(() => {});
  }, []);

  const openCreateModal = (defaultStatus: TaskStatus = 'TODO') => {
    setEditing(null);
    setTitle('');
    setDescription('');
    setProjectId(projectFilter || projects[0]?.id || '');
    setStatus(defaultStatus);
    setPriority('MEDIUM');
    setProgress(defaultStatus === 'DONE' ? 100 : defaultStatus === 'IN_PROGRESS' ? 50 : 0);
    setDueDate('');
    setAssigneeId('');
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (t: Task) => {
    setEditing(t);
    setTitle(t.title);
    setDescription(t.description || '');
    setProjectId(t.projectId);
    setStatus(t.status);
    setPriority(t.priority);
    setProgress(t.progress);
    setDueDate(t.dueDate ? t.dueDate.slice(0, 10) : '');
    setAssigneeId(t.assigneeId || '');
    setFormError('');
    setModalOpen(true);
  };

  const openDetailModal = async (t: Task) => {
    try {
      const res = await apiFetch<{ task: Task }>(`/tasks/${t.id}`);
      setDetailTask(res.task);
      setCommentText('');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to load task details', 'error');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (title.trim().length < 2) {
      setFormError('Task title must be at least 2 characters.');
      return;
    }
    if (!editing && !projectId) {
      setFormError('Please select a project.');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await apiFetch(`/tasks/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            title: title.trim(),
            description: description.trim() || null,
            status,
            priority,
            progress: Number(progress),
            dueDate: dueDate || null,
            ...(canAssign ? { assigneeId: assigneeId || null } : {}),
          }),
        });
        showToast('Task updated successfully');
      } else {
        await apiFetch('/tasks', {
          method: 'POST',
          body: JSON.stringify({
            title: title.trim(),
            description: description.trim() || undefined,
            projectId,
            status,
            priority,
            progress: Number(progress),
            dueDate: dueDate || null,
            ...(canAssign && assigneeId ? { assigneeId } : {}),
          }),
        });
        showToast('Task created successfully');
      }
      setModalOpen(false);
      fetchTasks();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Failed to save task');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatusChange = async (t: Task, newStatus: TaskStatus) => {
    if (!canEdit) return;
    try {
      const res = await apiFetch<{ task: Task }>(`/tasks/${t.id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: newStatus }),
      });
      setTasks((prev) => prev.map((item) => (item.id === t.id ? res.task : item)));
      if (detailTask?.id === t.id) {
        setDetailTask((prev) => (prev ? { ...prev, ...res.task } : null));
      }
      showToast(`Moved to ${newStatus.replace('_', ' ')}`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to update status', 'error');
    }
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detailTask || !commentText.trim()) return;
    setPostingComment(true);
    try {
      const res = await apiFetch<{ comment: NonNullable<Task['comments']>[number] }>(
        `/tasks/${detailTask.id}/comments`,
        {
          method: 'POST',
          body: JSON.stringify({ content: commentText.trim() }),
        }
      );
      setDetailTask((prev) =>
        prev
          ? {
              ...prev,
              comments: [...(prev.comments || []), res.comment],
            }
          : null
      );
      setTasks((prev) =>
        prev.map((item) =>
          item.id === detailTask.id
            ? {
                ...item,
                _count: { comments: (item._count?.comments || 0) + 1 },
              }
            : item
        )
      );
      setCommentText('');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to post comment', 'error');
    } finally {
      setPostingComment(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiFetch(`/tasks/${deleteTarget.id}`, { method: 'DELETE' });
      showToast('Task deleted');
      setDeleteTarget(null);
      if (detailTask?.id === deleteTarget.id) setDetailTask(null);
      fetchTasks();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to delete task', 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Tasks</h1>
          <p className="text-sm text-slate-500">
            Track execution, priorities, progress, and team collaboration.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-lg border border-slate-200 bg-white p-0.5">
            <button
              onClick={() => setViewMode('board')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
                viewMode === 'board' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" /> Board
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
                viewMode === 'list' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600'
              }`}
            >
              <List className="w-3.5 h-3.5" /> List
            </button>
          </div>

          {canCreate && projects.length > 0 && (
            <Button onClick={() => openCreateModal('TODO')}>
              <Plus className="w-4 h-4" />
              New Task
            </Button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks by title or description..."
            className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>
        <select
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white focus:border-indigo-500 focus:outline-none"
        >
          <option value="">All Active Projects</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.key} — {p.name}
            </option>
          ))}
        </select>
        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white focus:border-indigo-500 focus:outline-none"
        >
          <option value="ALL">All Priorities</option>
          <option value="URGENT">Urgent</option>
          <option value="HIGH">High</option>
          <option value="MEDIUM">Medium</option>
          <option value="LOW">Low</option>
        </select>
      </div>

      {loading ? (
        <PageLoader label="Loading tasks..." />
      ) : tasks.length === 0 ? (
        <EmptyState
          icon={<CheckSquare className="w-6 h-6" />}
          title="No tasks found"
          description="Create a new task or adjust your filters."
        />
      ) : viewMode === 'board' ? (
        /* Kanban Board */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {STATUS_COLUMNS.map((col) => {
            const colTasks = tasks.filter((t) => t.status === col.id);
            return (
              <div
                key={col.id}
                className="flex flex-col rounded-xl border border-slate-200 bg-slate-100/70 p-3 min-h-[320px]"
              >
                <div className="flex items-center justify-between mb-3 px-1">
                  <div className="flex items-center gap-2">
                    <Badge variant={col.badge}>{col.label}</Badge>
                    <span className="text-xs font-semibold text-slate-500">{colTasks.length}</span>
                  </div>
                  {canCreate && projects.length > 0 && (
                    <button
                      onClick={() => openCreateModal(col.id)}
                      className="rounded p-1 text-slate-400 hover:bg-white hover:text-slate-700 cursor-pointer"
                      title={`Add task to ${col.label}`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="space-y-2.5 flex-1">
                  {colTasks.map((t) => (
                    <div
                      key={t.id}
                      onClick={() => openDetailModal(t)}
                      className="rounded-lg border border-slate-200 bg-white p-3.5 shadow-2xs hover:border-indigo-300 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                          {t.project?.key}
                        </span>
                        <Badge variant={PRIORITY_BADGE[t.priority]}>{t.priority}</Badge>
                      </div>

                      <h4 className="text-sm font-semibold text-slate-900 leading-snug">
                        {t.title}
                      </h4>

                      <div className="mt-2.5">
                        <div className="h-1 w-full rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-indigo-600"
                            style={{ width: `${t.progress}%` }}
                          />
                        </div>
                      </div>

                      <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500">
                        <div className="flex items-center gap-2">
                          {t.dueDate && (
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="w-3 h-3" />
                              {new Date(t.dueDate).toLocaleDateString()}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1">
                            <MessageSquare className="w-3 h-3" />
                            {t._count?.comments ?? 0}
                          </span>
                        </div>
                        {t.assignee && (
                          <Avatar name={t.assignee.name} color={t.assignee.avatarColor} size="xs" />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* List View */
        <div className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Task</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Progress</th>
                  <th className="px-4 py-3">Assignee</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tasks.map((t) => {
                  const statusMeta = STATUS_COLUMNS.find((s) => s.id === t.status);
                  return (
                    <tr
                      key={t.id}
                      className="hover:bg-slate-50/70 cursor-pointer"
                      onClick={() => openDetailModal(t)}
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-600">
                            {t.project?.key}
                          </span>
                          <span className="font-medium text-slate-900">{t.title}</span>
                        </div>
                        {t.dueDate && (
                          <p className="mt-0.5 text-[11px] text-slate-400">
                            Due {new Date(t.dueDate).toLocaleDateString()}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                        {canEdit ? (
                          <select
                            value={t.status}
                            onChange={(e) =>
                              handleQuickStatusChange(t, e.target.value as TaskStatus)
                            }
                            className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs focus:border-indigo-500 focus:outline-none"
                          >
                            {STATUS_COLUMNS.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.label}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <Badge variant={statusMeta?.badge || 'neutral'}>
                            {statusMeta?.label || t.status}
                          </Badge>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={PRIORITY_BADGE[t.priority]}>{t.priority}</Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{t.progress}%</td>
                      <td className="px-4 py-3">
                        {t.assignee ? (
                          <div className="flex items-center gap-1.5 text-xs text-slate-700">
                            <Avatar name={t.assignee.name} color={t.assignee.avatarColor} size="xs" />
                            <span>{t.assignee.name}</span>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">Unassigned</span>
                        )}
                      </td>
                      <td
                        className="px-4 py-3 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1">
                          {canEdit && (
                            <Button variant="ghost" size="sm" onClick={() => openEditModal(t)}>
                              <Pencil className="w-3.5 h-3.5" />
                            </Button>
                          )}
                          {canDelete && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setDeleteTarget(t)}
                              className="text-rose-600 hover:text-rose-700"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create / Edit Task Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Task' : 'Create Task'}
        maxWidth="lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Task Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Configure production environment variables"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Project</label>
              <select
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                disabled={Boolean(editing)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-indigo-500 focus:outline-none disabled:bg-slate-100"
                required
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.key} — {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-indigo-500 focus:outline-none"
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => {
                  const s = e.target.value as TaskStatus;
                  setStatus(s);
                  if (s === 'DONE') setProgress(100);
                  else if (s === 'TODO') setProgress(0);
                }}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-indigo-500 focus:outline-none"
              >
                {STATUS_COLUMNS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Due Date</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Progress ({progress}%)
              </label>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={progress}
                onChange={(e) => setProgress(parseInt(e.target.value, 10))}
                className="w-full mt-2 accent-indigo-600"
              />
            </div>
          </div>

          {canAssign && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Assignee</label>
              <select
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-indigo-500 focus:outline-none"
              >
                <option value="">Unassigned</option>
                {userOptions.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.jobTitle || u.email})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Acceptance criteria, links, or notes..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? 'Save Changes' : 'Create Task'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Task Detail & Comments Modal */}
      <Modal
        open={Boolean(detailTask)}
        onClose={() => setDetailTask(null)}
        title={detailTask ? `${detailTask.project?.key || 'TASK'} — ${detailTask.title}` : ''}
        maxWidth="lg"
      >
        {detailTask && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={PRIORITY_BADGE[detailTask.priority]}>{detailTask.priority}</Badge>
                {canEdit ? (
                  <select
                    value={detailTask.status}
                    onChange={(e) =>
                      handleQuickStatusChange(detailTask, e.target.value as TaskStatus)
                    }
                    className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-medium"
                  >
                    {STATUS_COLUMNS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <Badge variant="indigo">{detailTask.status.replace('_', ' ')}</Badge>
                )}
                <span className="text-xs text-slate-500">Progress: {detailTask.progress}%</span>
              </div>

              <div className="flex items-center gap-1">
                {canEdit && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      const t = detailTask;
                      setDetailTask(null);
                      openEditModal(t);
                    }}
                  >
                    <Pencil className="w-3.5 h-3.5" /> Edit
                  </Button>
                )}
                {canDelete && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setDeleteTarget(detailTask)}
                    className="text-rose-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                )}
              </div>
            </div>

            <p className="text-sm text-slate-700 whitespace-pre-wrap rounded-lg bg-slate-50 p-3 border border-slate-200/70">
              {detailTask.description || 'No description provided.'}
            </p>

            <div className="flex flex-wrap items-center gap-6 text-xs text-slate-500">
              <div>
                <span className="text-slate-400">Assignee: </span>
                <span className="font-medium text-slate-800">
                  {detailTask.assignee ? detailTask.assignee.name : 'Unassigned'}
                </span>
              </div>
              <div>
                <span className="text-slate-400">Created by: </span>
                <span className="font-medium text-slate-800">{detailTask.creator?.name}</span>
              </div>
              {detailTask.dueDate && (
                <div>
                  <span className="text-slate-400">Due: </span>
                  <span className="font-medium text-slate-800">
                    {new Date(detailTask.dueDate).toLocaleDateString()}
                  </span>
                </div>
              )}
            </div>

            {/* Comments */}
            <div className="border-t border-slate-200 pt-4 space-y-3">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Comments & Activity ({detailTask.comments?.length || 0})
              </h4>

              <div className="space-y-2.5 max-h-52 overflow-y-auto pr-1">
                {!detailTask.comments || detailTask.comments.length === 0 ? (
                  <p className="text-xs text-slate-400">No comments yet. Start the discussion below.</p>
                ) : (
                  detailTask.comments.map((c) => (
                    <div key={c.id} className="flex items-start gap-2.5 rounded-lg bg-slate-50 p-2.5">
                      <Avatar name={c.author.name} color={c.author.avatarColor} size="xs" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900">
                            {c.author.name}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            {new Date(c.createdAt).toLocaleString()}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-700 whitespace-pre-wrap">
                          {c.content}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handlePostComment} className="flex gap-2">
                <input
                  type="text"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Write a comment or status update..."
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
                />
                <Button type="submit" size="sm" loading={postingComment} disabled={!commentText.trim()}>
                  <Send className="w-3.5 h-3.5" />
                  Post
                </Button>
              </form>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        confirmLabel="Delete Task"
        title="Delete Task"
        description={`Are you sure you want to permanently delete '${deleteTarget?.title}'?`}
      />
    </div>
  );
};
