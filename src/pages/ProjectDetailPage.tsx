import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  Users,
  CheckSquare,
  History,
  Plus,
  Trash2,
  Send,
  Pencil,
  Flag,
  CheckCircle2,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import type {
  ActivityEntry,
  Milestone,
  PageResult,
  Project,
  ProjectMember,
  ProjectRole,
  ProjectSummary,
  Task,
  TaskComment,
  TaskPriority,
  TaskStatus,
  UserItem,
} from '../types';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Badge } from '../components/ui/Badge';
import { Avatar } from '../components/ui/Avatar';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { PageLoader } from '../components/ui/Spinner';

const STATUS_COLUMNS: Array<{ id: TaskStatus; label: string }> = [
  { id: 'TODO', label: 'To Do' },
  { id: 'IN_PROGRESS', label: 'In Progress' },
  { id: 'IN_REVIEW', label: 'In Review' },
  { id: 'DONE', label: 'Done' },
];

const PROJECT_ROLES: ProjectRole[] = ['LEAD', 'MEMBER', 'VIEWER'];

export const ProjectDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const projectId = Number(id);
  const { user: currentUser, hasPermission, lastLiveEvent } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<'overview' | 'tasks' | 'milestones' | 'team' | 'activity'>('tasks');
  const [project, setProject] = useState<Project | null>(null);
  const [summary, setSummary] = useState<ProjectSummary | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [members, setMembers] = useState<ProjectMember[]>([]);
  const [activities, setActivities] = useState<ActivityEntry[]>([]);
  const [allUsers, setAllUsers] = useState<UserItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Task create/edit modal
  const [taskModal, setTaskModal] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [tTitle, setTTitle] = useState('');
  const [tDesc, setTDesc] = useState('');
  const [tPriority, setTPriority] = useState<TaskPriority>('MEDIUM');
  const [tAssigneeId, setTAssigneeId] = useState<number | ''>('');
  const [tDueDate, setTDueDate] = useState('');
  const [savingTask, setSavingTask] = useState(false);

  // Task detail modal
  const [detailTask, setDetailTask] = useState<Task | null>(null);
  const [comments, setComments] = useState<TaskComment[]>([]);
  const [taskActivity, setTaskActivity] = useState<ActivityEntry[]>([]);
  const [commentText, setCommentText] = useState('');
  const [postingComment, setPostingComment] = useState(false);

  // Milestone modal
  const [msModal, setMsModal] = useState(false);
  const [editingMs, setEditingMs] = useState<Milestone | null>(null);
  const [msName, setMsName] = useState('');
  const [msDesc, setMsDesc] = useState('');
  const [msDue, setMsDue] = useState('');
  const [savingMs, setSavingMs] = useState(false);

  // Add member
  const [addUserId, setAddUserId] = useState<number | ''>('');
  const [addMemberRole, setAddMemberRole] = useState<'LEAD' | 'MEMBER' | 'VIEWER'>('MEMBER');
  const [addingMember, setAddingMember] = useState(false);

  const isOwnerOrAll = Boolean(
    project && currentUser && (project.owner.id === currentUser.id || hasPermission('PROJECT_VIEW_ALL'))
  );
  const isOwnerOrLead = Boolean(isOwnerOrAll || project?.myRole === 'LEAD');
  const canManageTeam = Boolean(hasPermission('PROJECT_MEMBER_MANAGE') && isOwnerOrAll);

  const loadAll = useCallback(async () => {
    if (!projectId) return;
    try {
      const proj = await apiFetch<Project>(`/projects/${projectId}`);
      setProject(proj);

      const promises: Array<Promise<unknown>> = [
        apiFetch<PageResult<ProjectMember>>(`/projects/${projectId}/members?page=0&size=100`).then(
          (r) => setMembers(r.items)
        ),
        apiFetch<PageResult<Milestone>>(`/projects/${projectId}/milestones?page=0&size=50`)
          .then((r) => setMilestones(r.items))
          .catch(() => {}),
      ];

      if (hasPermission('TASK_VIEW')) {
        promises.push(
          apiFetch<ProjectSummary>(`/projects/${projectId}/summary`).then(setSummary),
          apiFetch<PageResult<Task>>(`/projects/${projectId}/tasks?page=0&size=100`).then((r) =>
            setTasks(r.items)
          ),
          apiFetch<PageResult<ActivityEntry>>(`/projects/${projectId}/activity?page=0&size=30`).then(
            (r) => setActivities(r.items)
          )
        );
      }

      await Promise.all(promises);
      setError('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load project');
    } finally {
      setLoading(false);
    }
  }, [projectId, hasPermission]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (hasPermission('USER_VIEW')) {
      apiFetch<PageResult<UserItem>>('/users?active=true&size=100')
        .then((r) => setAllUsers(r.items))
        .catch(() => {});
    }
  }, [hasPermission]);

  useEffect(() => {
    if (
      lastLiveEvent &&
      (lastLiveEvent.type === 'ready' ||
        (lastLiveEvent.projectId && lastLiveEvent.projectId === projectId) ||
        lastLiveEvent.resource === 'PROJECT')
    ) {
      loadAll();
    }
  }, [lastLiveEvent, projectId, loadAll]);

  const openTaskCreate = () => {
    setEditingTask(null);
    setTTitle('');
    setTDesc('');
    setTPriority('MEDIUM');
    setTAssigneeId('');
    setTDueDate('');
    setTaskModal(true);
  };

  const openTaskEdit = (t: Task) => {
    setEditingTask(t);
    setTTitle(t.title);
    setTDesc(t.description || '');
    setTPriority(t.priority);
    setTAssigneeId(t.assignee?.id || '');
    setTDueDate(t.dueDate || '');
    setTaskModal(true);
  };

  const handleSaveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingTask(true);
    try {
      const payload = {
        title: tTitle.trim(),
        description: tDesc.trim() || null,
        priority: tPriority,
        assigneeId: tAssigneeId ? Number(tAssigneeId) : null,
        dueDate: tDueDate || null,
      };
      if (editingTask) {
        await apiFetch(`/tasks/${editingTask.id}`, { method: 'PUT', body: payload });
        showToast('Task updated');
      } else {
        await apiFetch(`/projects/${projectId}/tasks`, { method: 'POST', body: payload });
        showToast('Task created');
      }
      setTaskModal(false);
      loadAll();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to save task', 'error');
    } finally {
      setSavingTask(false);
    }
  };

  const handleStatusChange = async (taskId: number, status: TaskStatus) => {
    try {
      const updated = await apiFetch<Task>(`/tasks/${taskId}/status`, {
        method: 'PATCH',
        body: { status },
      });
      setTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)));
      if (detailTask?.id === taskId) setDetailTask(updated);
      showToast(`Status changed to ${status.replace('_', ' ')}`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to change status', 'error');
    }
  };

  const openTaskDetail = async (t: Task) => {
    setDetailTask(t);
    setCommentText('');
    try {
      const [cRes, aRes] = await Promise.all([
        apiFetch<PageResult<TaskComment>>(`/tasks/${t.id}/comments?page=0&size=50`),
        apiFetch<PageResult<ActivityEntry>>(`/tasks/${t.id}/activity?page=0&size=30`),
      ]);
      setComments(cRes.items);
      setTaskActivity(aRes.items);
    } catch {
      // ignore
    }
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detailTask || !commentText.trim()) return;
    setPostingComment(true);
    try {
      const created = await apiFetch<TaskComment>(`/tasks/${detailTask.id}/comments`, {
        method: 'POST',
        body: { text: commentText.trim() },
      });
      setComments((prev) => [...prev, created]);
      setCommentText('');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to add comment', 'error');
    } finally {
      setPostingComment(false);
    }
  };

  const handleSaveMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingMs(true);
    try {
      const payload = {
        name: msName.trim(),
        description: msDesc.trim() || null,
        dueDate: msDue || null,
      };
      if (editingMs) {
        await apiFetch(`/milestones/${editingMs.id}`, { method: 'PUT', body: payload });
        showToast('Milestone updated');
      } else {
        await apiFetch(`/projects/${projectId}/milestones`, { method: 'POST', body: payload });
        showToast('Milestone created');
      }
      setMsModal(false);
      loadAll();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to save milestone', 'error');
    } finally {
      setSavingMs(false);
    }
  };

  const handleToggleMilestone = async (m: Milestone) => {
    try {
      await apiFetch(`/milestones/${m.id}/completed`, {
        method: 'PATCH',
        body: { completed: !m.completed },
      });
      showToast(m.completed ? 'Milestone reopened' : 'Milestone completed');
      loadAll();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to update milestone', 'error');
    }
  };

  const handleDeleteMilestone = async (id: number) => {
    try {
      await apiFetch(`/milestones/${id}`, { method: 'DELETE' });
      showToast('Milestone deleted');
      loadAll();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to delete milestone', 'error');
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addUserId) return;
    setAddingMember(true);
    try {
      const updated = await apiFetch<ProjectMember[]>(`/projects/${projectId}/members`, {
        method: 'POST',
        body: { userIds: [Number(addUserId)], role: addMemberRole },
      });
      setMembers(updated);
      setAddUserId('');
      showToast('Team member added');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to add member', 'error');
    } finally {
      setAddingMember(false);
    }
  };

  const handleChangeMemberRole = async (userId: number, role: ProjectRole) => {
    try {
      const updated = await apiFetch<ProjectMember>(`/projects/${projectId}/members/${userId}`, {
        method: 'PATCH',
        body: { role },
      });
      setMembers((prev) => prev.map((m) => (m.userId === userId ? updated : m)));
      showToast(`Project role updated to ${role}`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to change member role', 'error');
    }
  };

  const handleRemoveMember = async (userId: number) => {
    try {
      await apiFetch(`/projects/${projectId}/members/${userId}`, { method: 'DELETE' });
      setMembers((prev) => prev.filter((m) => m.userId !== userId));
      showToast('Member removed');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to remove member', 'error');
    }
  };

  if (loading) return <PageLoader label="Loading project..." />;
  if (error || !project) {
    return (
      <div className="space-y-3">
        <Link to="/projects" className="inline-flex items-center gap-1 text-xs text-blue-600">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Projects
        </Link>
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error || 'Project not found'}
        </div>
      </div>
    );
  }

  const assigneeOptions = [
    { id: project.owner.id, fullName: `${project.owner.fullName} (Owner)` },
    ...members
      .filter((m) => m.active && m.userId !== project.owner.id && m.projectRole !== 'VIEWER')
      .map((m) => ({ id: m.userId, fullName: `${m.fullName} (${m.projectRole})` })),
  ];

  const memberIdsSet = new Set([project.owner.id, ...members.map((m) => m.userId)]);
  const availableUsersToAdd = allUsers.filter((u) => !memberIdsSet.has(u.id));

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/projects"
          className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800 mb-3"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Projects
        </Link>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Badge variant="indigo">{project.status.replace('_', ' ')}</Badge>
              {project.myRole && <Badge variant="emerald">My Role: {project.myRole}</Badge>}
              {project.archived && <Badge variant="rose">Archived (Read-only)</Badge>}
            </div>
            {summary && (
              <span className="text-xs font-semibold text-blue-700">
                Progress: {summary.progressPercent}% ({summary.tasks.byStatus.DONE}/{summary.tasks.total} done)
              </span>
            )}
          </div>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">{project.name}</h1>
          <p className="mt-1 text-sm text-slate-600">{project.description || 'No description.'}</p>
          <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap gap-6 text-xs text-slate-600">
            <div className="flex items-center gap-2">
              <Avatar name={project.owner.fullName} color="#2563EB" size="xs" />
              <span>Owner: {project.owner.fullName}</span>
            </div>
            {(project.startDate || project.endDate) && (
              <div className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <span>
                  {project.startDate || 'TBD'} → {project.endDate || 'TBD'}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-white border border-slate-200 p-1">
          <button
            onClick={() => setTab('tasks')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
              tab === 'tasks' ? 'bg-blue-600 text-white' : 'text-slate-600'
            }`}
          >
            <CheckSquare className="w-3.5 h-3.5" /> Tasks ({tasks.length})
          </button>
          <button
            onClick={() => setTab('milestones')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
              tab === 'milestones' ? 'bg-blue-600 text-white' : 'text-slate-600'
            }`}
          >
            <Flag className="w-3.5 h-3.5" /> Milestones ({milestones.length})
          </button>
          <button
            onClick={() => setTab('overview')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
              tab === 'overview' ? 'bg-blue-600 text-white' : 'text-slate-600'
            }`}
          >
            Workload Summary
          </button>
          <button
            onClick={() => setTab('team')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
              tab === 'team' ? 'bg-blue-600 text-white' : 'text-slate-600'
            }`}
          >
            <Users className="w-3.5 h-3.5" /> Team ({members.length})
          </button>
          <button
            onClick={() => setTab('activity')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
              tab === 'activity' ? 'bg-blue-600 text-white' : 'text-slate-600'
            }`}
          >
            <History className="w-3.5 h-3.5" /> Activity
          </button>
        </div>

        {tab === 'tasks' && hasPermission('TASK_CREATE') && isOwnerOrLead && !project.archived && (
          <Button onClick={openTaskCreate} className="bg-blue-600 hover:bg-blue-700" size="sm">
            <Plus className="w-3.5 h-3.5" /> New Task
          </Button>
        )}
        {tab === 'milestones' && isOwnerOrLead && !project.archived && (
          <Button
            onClick={() => {
              setEditingMs(null);
              setMsName('');
              setMsDesc('');
              setMsDue('');
              setMsModal(true);
            }}
            className="bg-blue-600 hover:bg-blue-700"
            size="sm"
          >
            <Plus className="w-3.5 h-3.5" /> New Milestone
          </Button>
        )}
      </div>

      {tab === 'tasks' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {STATUS_COLUMNS.map((col) => {
            const colTasks = tasks.filter((t) => t.status === col.id);
            return (
              <div
                key={col.id}
                className="rounded-xl border border-slate-200 bg-slate-100/70 p-3 min-h-[260px]"
              >
                <div className="flex items-center justify-between mb-3 px-1">
                  <span className="text-xs font-bold text-slate-700">{col.label}</span>
                  <span className="text-xs font-semibold text-slate-500">{colTasks.length}</span>
                </div>
                <div className="space-y-2.5">
                  {colTasks.map((t) => (
                    <div
                      key={t.id}
                      onClick={() => openTaskDetail(t)}
                      className="rounded-lg border border-slate-200 bg-white p-3.5 shadow-2xs hover:border-blue-300 cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <Badge
                          variant={
                            t.priority === 'HIGH' ? 'rose' : t.priority === 'MEDIUM' ? 'sky' : 'neutral'
                          }
                        >
                          {t.priority}
                        </Badge>
                        {t.dueDate && <span className="text-[10px] text-slate-400">{t.dueDate}</span>}
                      </div>
                      <p className="text-sm font-semibold text-slate-900">{t.title}</p>
                      {t.assignee && (
                        <div className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-500">
                          <Avatar name={t.assignee.fullName} color="#2563EB" size="xs" />
                          <span>{t.assignee.fullName}</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'milestones' && (
        <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-100 shadow-2xs">
          {milestones.length === 0 ? (
            <p className="p-6 text-center text-xs text-slate-500">No milestones created yet.</p>
          ) : (
            milestones.map((m) => (
              <div key={m.id} className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm text-slate-900">{m.name}</span>
                    <Badge variant={m.completed ? 'emerald' : m.overdue ? 'rose' : 'indigo'}>
                      {m.completed ? 'Completed' : m.overdue ? 'Overdue' : 'Open'}
                    </Badge>
                  </div>
                  {m.description && <p className="mt-1 text-xs text-slate-500">{m.description}</p>}
                  <p className="mt-1 text-[11px] text-slate-400">
                    {m.dueDate ? `Due: ${m.dueDate} · ` : ''}
                    Tasks: {m.doneTasks}/{m.totalTasks} done
                  </p>
                </div>
                {isOwnerOrLead && !project.archived && (
                  <div className="flex items-center gap-1.5">
                    <Button size="sm" variant="secondary" onClick={() => handleToggleMilestone(m)}>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {m.completed ? 'Reopen' : 'Complete'}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setEditingMs(m);
                        setMsName(m.name);
                        setMsDesc(m.description || '');
                        setMsDue(m.dueDate || '');
                        setMsModal(true);
                      }}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-rose-600"
                      onClick={() => handleDeleteMilestone(m.id)}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'overview' && summary && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
          <h3 className="text-sm font-semibold text-slate-900">Team Workload</h3>
          {summary.workload.length === 0 ? (
            <p className="text-xs text-slate-500">No tasks assigned yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {summary.workload.map((w, idx) => (
                <div key={idx} className="py-2.5 flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-800">
                    {w.assignee ? w.assignee.fullName : 'Unassigned'}
                  </span>
                  <div className="flex gap-4 text-slate-600">
                    <span>Total: {w.total}</span>
                    <span>Open: {w.open}</span>
                    <span className="text-rose-600">Overdue: {w.overdue}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'team' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
          {canManageTeam && !project.archived && availableUsersToAdd.length > 0 && (
            <form onSubmit={handleAddMember} className="flex flex-wrap gap-2 pb-3 border-b border-slate-100">
              <select
                value={addUserId}
                onChange={(e) => setAddUserId(e.target.value ? Number(e.target.value) : '')}
                className="flex-1 min-w-[200px] rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white"
              >
                <option value="">Select user to add...</option>
                {availableUsersToAdd.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.fullName} ({u.role.name})
                  </option>
                ))}
              </select>
              <select
                value={addMemberRole}
                onChange={(e) => setAddMemberRole(e.target.value as 'LEAD' | 'MEMBER' | 'VIEWER')}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white"
              >
                {PROJECT_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
              <Button
                type="submit"
                size="sm"
                loading={addingMember}
                disabled={!addUserId}
                className="bg-blue-600 hover:bg-blue-700"
              >
                Add Member
              </Button>
            </form>
          )}
          <div className="divide-y divide-slate-100">
            {members.length === 0 ? (
              <p className="text-xs text-slate-500">No additional team members added yet.</p>
            ) : (
              members.map((m) => (
                <div key={m.userId} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <Avatar name={m.fullName} color="#2563EB" size="sm" />
                    <div>
                      <p className="text-sm font-medium text-slate-900">{m.fullName}</p>
                      <p className="text-xs text-slate-500">
                        @{m.username} · {m.role}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {canManageTeam && !project.archived ? (
                      <select
                        value={m.projectRole}
                        onChange={(e) => handleChangeMemberRole(m.userId, e.target.value as ProjectRole)}
                        className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs"
                      >
                        {PROJECT_ROLES.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <Badge variant="indigo">{m.projectRole}</Badge>
                    )}
                    {canManageTeam && !project.archived && (
                      <button
                        onClick={() => handleRemoveMember(m.userId)}
                        className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'activity' && (
        <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-100 shadow-2xs">
          {activities.length === 0 ? (
            <p className="p-6 text-center text-xs text-slate-500">No activity recorded yet.</p>
          ) : (
            activities.map((a) => (
              <div key={a.id} className="px-5 py-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900">
                    {a.actor.fullName} · {a.type.replace(/_/g, ' ')}
                    {a.task ? ` (${a.task.title})` : ''}
                  </span>
                  <span className="text-slate-400">{new Date(a.createdAt).toLocaleString()}</span>
                </div>
                {a.changes.length > 0 && (
                  <p className="mt-1 text-slate-500">
                    {a.changes.map((c) => `${c.field}: ${c.from ?? '—'} → ${c.to ?? '—'}`).join(' | ')}
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Create / Edit Task Modal */}
      <Modal
        open={taskModal}
        onClose={() => setTaskModal(false)}
        title={editingTask ? 'Edit Task' : 'Create Task'}
      >
        <form onSubmit={handleSaveTask} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Title</label>
            <input
              type="text"
              value={tTitle}
              onChange={(e) => setTTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              required
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Priority</label>
              <select
                value={tPriority}
                onChange={(e) => setTPriority(e.target.value as TaskPriority)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Assignee</label>
              <select
                value={tAssigneeId}
                onChange={(e) => setTAssigneeId(e.target.value ? Number(e.target.value) : '')}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="">Unassigned</option>
                {assigneeOptions.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.fullName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Due Date</label>
              <input
                type="date"
                value={tDueDate}
                onChange={(e) => setTDueDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
            <textarea
              rows={3}
              value={tDesc}
              onChange={(e) => setTDesc(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setTaskModal(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={savingTask} className="bg-blue-600 hover:bg-blue-700">
              {editingTask ? 'Save Task' : 'Create Task'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Milestone Modal */}
      <Modal
        open={msModal}
        onClose={() => setMsModal(false)}
        title={editingMs ? 'Edit Milestone' : 'Create Milestone'}
      >
        <form onSubmit={handleSaveMilestone} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Milestone Name</label>
            <input
              type="text"
              value={msName}
              onChange={(e) => setMsName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Due Date</label>
            <input
              type="date"
              value={msDue}
              onChange={(e) => setMsDue(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
            <textarea
              rows={3}
              value={msDesc}
              onChange={(e) => setMsDesc(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setMsModal(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={savingMs} className="bg-blue-600 hover:bg-blue-700">
              {editingMs ? 'Save Milestone' : 'Create Milestone'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Task Detail, Comments & Activity Modal */}
      <Modal
        open={Boolean(detailTask)}
        onClose={() => setDetailTask(null)}
        title={detailTask?.title || ''}
        maxWidth="lg"
      >
        {detailTask && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Badge variant="indigo">{detailTask.priority}</Badge>
                {hasPermission('TASK_STATUS') &&
                !project.archived &&
                (detailTask.assignee?.id === currentUser?.id || isOwnerOrLead) ? (
                  <select
                    value={detailTask.status}
                    onChange={(e) => handleStatusChange(detailTask.id, e.target.value as TaskStatus)}
                    className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-medium"
                  >
                    {STATUS_COLUMNS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <Badge variant="neutral">{detailTask.status}</Badge>
                )}
              </div>
              {hasPermission('TASK_UPDATE') && isOwnerOrLead && !project.archived && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    const t = detailTask;
                    setDetailTask(null);
                    openTaskEdit(t);
                  }}
                >
                  <Pencil className="w-3.5 h-3.5" /> Edit
                </Button>
              )}
            </div>

            <p className="text-sm text-slate-700 bg-slate-50 p-3 rounded-lg border border-slate-200">
              {detailTask.description || 'No description.'}
            </p>

            <div className="border-t border-slate-200 pt-3 space-y-2.5">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Comments ({comments.length})
              </h4>
              <div className="max-h-40 overflow-y-auto space-y-2">
                {comments.map((c) => (
                  <div key={c.id} className="rounded-lg bg-slate-50 p-2.5 text-xs">
                    <div className="flex justify-between font-semibold text-slate-800">
                      <span>{c.author.fullName}</span>
                      <span className="text-slate-400 font-normal">
                        {new Date(c.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="mt-0.5 text-slate-700">{c.text}</p>
                  </div>
                ))}
              </div>
              {hasPermission('TASK_COMMENT') && !project.archived && (
                <form onSubmit={handlePostComment} className="flex gap-2">
                  <input
                    type="text"
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder="Write a comment..."
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                  <Button
                    type="submit"
                    size="sm"
                    loading={postingComment}
                    disabled={!commentText.trim()}
                    className="bg-blue-600 hover:bg-blue-700"
                  >
                    <Send className="w-3.5 h-3.5" /> Post
                  </Button>
                </form>
              )}
            </div>

            {taskActivity.length > 0 && (
              <div className="border-t border-slate-200 pt-3 space-y-1.5">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Task Activity
                </h4>
                <div className="max-h-32 overflow-y-auto space-y-1 text-[11px] text-slate-500">
                  {taskActivity.map((a) => (
                    <div key={a.id}>
                      <span className="font-semibold text-slate-700">{a.actor.fullName}</span>{' '}
                      {a.type.replace(/_/g, ' ')} · {new Date(a.createdAt).toLocaleString()}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};
