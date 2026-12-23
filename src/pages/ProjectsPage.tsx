import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  Search,
  FolderKanban,
  Calendar,
  Archive,
  ArchiveRestore,
  Pencil,
  Users,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { Project, ProjectMemberUser, ProjectStatus } from '../types';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Avatar } from '../components/ui/Avatar';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState, PageLoader } from '../components/ui/Spinner';

const STATUS_BADGE: Record<ProjectStatus, 'indigo' | 'emerald' | 'amber' | 'neutral'> = {
  PLANNING: 'indigo',
  ACTIVE: 'emerald',
  ON_HOLD: 'amber',
  COMPLETED: 'neutral',
};

export const ProjectsPage: React.FC = () => {
  const { user: currentUser, hasPermission } = useAuth();
  const { showToast } = useToast();

  const [projects, setProjects] = useState<Project[]>([]);
  const [userOptions, setUserOptions] = useState<ProjectMemberUser[]>([]);
  const [loading, setLoading] = useState(true);

  const [tab, setTab] = useState<'active' | 'archived'>('active');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [name, setName] = useState('');
  const [key, setKey] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<ProjectStatus>('PLANNING');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [ownerId, setOwnerId] = useState('');
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [archiveTarget, setArchiveTarget] = useState<Project | null>(null);
  const [archiving, setArchiving] = useState(false);

  const canCreate = hasPermission('projects', 'create');
  const canEdit = hasPermission('projects', 'edit');
  const canDelete = hasPermission('projects', 'delete');
  const canAssign = hasPermission('projects', 'assign');

  const fetchProjects = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        archived: tab === 'archived' ? 'true' : 'false',
      });
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter !== 'ALL') params.set('status', statusFilter);

      const res = await apiFetch<{ projects: Project[] }>(`/projects?${params.toString()}`);
      setProjects(res.projects);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to load projects', 'error');
    } finally {
      setLoading(false);
    }
  }, [tab, search, statusFilter, showToast]);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  useEffect(() => {
    apiFetch<{ users: ProjectMemberUser[] }>('/users/options')
      .then((res) => setUserOptions(res.users))
      .catch(() => {});
  }, []);

  const openCreateModal = () => {
    setEditing(null);
    setName('');
    setKey('');
    setDescription('');
    setStatus('PLANNING');
    setStartDate('');
    setEndDate('');
    setOwnerId(currentUser?.id || '');
    setMemberIds(currentUser ? [currentUser.id] : []);
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (p: Project) => {
    setEditing(p);
    setName(p.name);
    setKey(p.key);
    setDescription(p.description || '');
    setStatus(p.status);
    setStartDate(p.startDate ? p.startDate.slice(0, 10) : '');
    setEndDate(p.endDate ? p.endDate.slice(0, 10) : '');
    setOwnerId(p.ownerId);
    setMemberIds(p.members.map((m) => m.id));
    setFormError('');
    setModalOpen(true);
  };

  const toggleMember = (id: string) => {
    setMemberIds((prev) =>
      prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (name.trim().length < 2) {
      setFormError('Project name must be at least 2 characters.');
      return;
    }
    if (!editing && !/^[A-Za-z0-9]{2,10}$/.test(key.trim())) {
      setFormError('Project key must be 2-10 alphanumeric characters (e.g. CORE).');
      return;
    }
    if (startDate && endDate && new Date(endDate) < new Date(startDate)) {
      setFormError('End date cannot be earlier than start date.');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await apiFetch(`/projects/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            name: name.trim(),
            description: description.trim() || null,
            status,
            startDate: startDate || null,
            endDate: endDate || null,
            ...(canAssign ? { ownerId, memberIds } : {}),
          }),
        });
        showToast('Project updated successfully');
      } else {
        await apiFetch('/projects', {
          method: 'POST',
          body: JSON.stringify({
            name: name.trim(),
            key: key.trim().toUpperCase(),
            description: description.trim() || undefined,
            status,
            startDate: startDate || null,
            endDate: endDate || null,
            ...(canAssign ? { ownerId, memberIds } : {}),
          }),
        });
        showToast('Project created successfully');
      }
      setModalOpen(false);
      fetchProjects();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Failed to save project');
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async () => {
    if (!archiveTarget) return;
    setArchiving(true);
    try {
      await apiFetch(`/projects/${archiveTarget.id}/archive`, {
        method: 'PATCH',
        body: JSON.stringify({ isArchived: !archiveTarget.isArchived }),
      });
      showToast(
        `Project '${archiveTarget.name}' ${archiveTarget.isArchived ? 'restored' : 'archived'}`
      );
      setArchiveTarget(null);
      fetchProjects();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to update project', 'error');
    } finally {
      setArchiving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Projects</h1>
          <p className="text-sm text-slate-500">
            Organize initiatives, allocate teams, and track delivery timelines.
          </p>
        </div>
        {canCreate && (
          <Button onClick={openCreateModal}>
            <Plus className="w-4 h-4" />
            New Project
          </Button>
        )}
      </div>

      {/* Tabs & Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-2xs">
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit">
          <button
            onClick={() => setTab('active')}
            className={`rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
              tab === 'active'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Active Projects
          </button>
          <button
            onClick={() => setTab('archived')}
            className={`rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
              tab === 'archived'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Archived
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 flex-1 sm:max-w-md">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search projects..."
              className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white focus:border-indigo-500 focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="PLANNING">Planning</option>
            <option value="ACTIVE">Active</option>
            <option value="ON_HOLD">On Hold</option>
            <option value="COMPLETED">Completed</option>
          </select>
        </div>
      </div>

      {/* Grid */}
      {loading ? (
        <PageLoader label="Loading projects..." />
      ) : projects.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="w-6 h-6" />}
          title={tab === 'archived' ? 'No archived projects' : 'No projects found'}
          description={
            tab === 'archived'
              ? 'Archived projects are preserved here for historical reference.'
              : 'Create your first project or adjust your filters.'
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {projects.map((p) => (
            <div
              key={p.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-2xs hover:border-slate-300 transition-colors"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                      {p.key}
                    </span>
                    <Badge variant={STATUS_BADGE[p.status]}>{p.status.replace('_', ' ')}</Badge>
                  </div>
                  <div className="flex items-center gap-1">
                    {canEdit && (
                      <button
                        onClick={() => openEditModal(p)}
                        title="Edit project"
                        className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {canDelete && (
                      <button
                        onClick={() => setArchiveTarget(p)}
                        title={p.isArchived ? 'Restore project' : 'Archive project'}
                        className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-600 cursor-pointer"
                      >
                        {p.isArchived ? (
                          <ArchiveRestore className="w-3.5 h-3.5" />
                        ) : (
                          <Archive className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                  </div>
                </div>

                <Link
                  to={`/projects/${p.id}`}
                  className="mt-2.5 block text-base font-semibold text-slate-900 hover:text-indigo-600"
                >
                  {p.name}
                </Link>
                <p className="mt-1 text-xs text-slate-500 line-clamp-2 min-h-[32px]">
                  {p.description || 'No description provided.'}
                </p>

                {/* Timeline */}
                {(p.startDate || p.endDate) && (
                  <div className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-500">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    <span>
                      {p.startDate ? new Date(p.startDate).toLocaleDateString() : 'TBD'} →{' '}
                      {p.endDate ? new Date(p.endDate).toLocaleDateString() : 'TBD'}
                    </span>
                  </div>
                )}
              </div>

              <div className="mt-4 pt-4 border-t border-slate-100 space-y-3">
                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-slate-500">
                      {p.completedTasks}/{p.totalTasks} tasks
                    </span>
                    <span className="font-semibold text-slate-800">{p.progress}%</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-indigo-600"
                      style={{ width: `${p.progress}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs text-slate-600">
                    <Avatar name={p.owner.name} color={p.owner.avatarColor} size="xs" />
                    <span className="truncate max-w-[110px]">{p.owner.name}</span>
                  </div>
                  <div className="flex items-center gap-1 text-xs text-slate-500">
                    <Users className="w-3.5 h-3.5 text-slate-400" />
                    <span>{p.members.length}</span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Project: ${editing.name}` : 'Create New Project'}
        maxWidth="lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Project Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Mobile App v3"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Project Key</label>
              <input
                type="text"
                value={key}
                onChange={(e) => setKey(e.target.value.toUpperCase())}
                disabled={Boolean(editing)}
                placeholder="MOB"
                maxLength={10}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono uppercase focus:border-indigo-500 focus:outline-none disabled:bg-slate-100"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Project goals and scope..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-indigo-500 focus:outline-none"
              >
                <option value="PLANNING">Planning</option>
                <option value="ACTIVE">Active</option>
                <option value="ON_HOLD">On Hold</option>
                <option value="COMPLETED">Completed</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Start Date</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">End Date</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          {canAssign && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Project Owner
                </label>
                <select
                  value={ownerId}
                  onChange={(e) => setOwnerId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-indigo-500 focus:outline-none"
                >
                  {userOptions.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.email})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Team Allocation ({memberIds.length} selected)
                </label>
                <div className="max-h-36 overflow-y-auto rounded-lg border border-slate-200 divide-y divide-slate-100">
                  {userOptions.map((u) => {
                    const checked = memberIds.includes(u.id) || u.id === ownerId;
                    return (
                      <label
                        key={u.id}
                        className="flex items-center justify-between px-3 py-2 text-xs hover:bg-slate-50 cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={u.id === ownerId}
                            onChange={() => toggleMember(u.id)}
                            className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                          />
                          <Avatar name={u.name} color={u.avatarColor} size="xs" />
                          <span className="font-medium text-slate-800">{u.name}</span>
                        </div>
                        <span className="text-slate-400">
                          {u.id === ownerId ? 'Owner' : u.jobTitle || u.email}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? 'Save Project' : 'Create Project'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={handleArchive}
        loading={archiving}
        variant={archiveTarget?.isArchived ? 'primary' : 'danger'}
        confirmLabel={archiveTarget?.isArchived ? 'Restore' : 'Archive'}
        title={archiveTarget?.isArchived ? 'Restore Project' : 'Archive Project'}
        description={
          archiveTarget?.isArchived
            ? `Restore '${archiveTarget?.name}' back to active projects?`
            : `Archive '${archiveTarget?.name}'? All tasks and history will be preserved.`
        }
      />
    </div>
  );
};
