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
  Copy,
} from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api';
import type { PageResult, Project, ProjectStatus, UserItem } from '../types';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Avatar } from '../components/ui/Avatar';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState, PageLoader } from '../components/ui/Spinner';
import { ToggleSwitch } from '../components/ui/ToggleSwitch';

const STATUS_BADGE: Record<ProjectStatus, 'indigo' | 'emerald' | 'amber' | 'neutral'> = {
  PLANNED: 'indigo',
  ACTIVE: 'emerald',
  ON_HOLD: 'amber',
  COMPLETED: 'neutral',
};

export const ProjectsPage: React.FC = () => {
  const { user: currentUser, hasPermission, lastLiveEvent } = useAuth();
  const { showToast } = useToast();

  const [projects, setProjects] = useState<Project[]>([]);
  const [ownerOptions, setOwnerOptions] = useState<Array<{ id: number; fullName: string }>>([]);
  const [loading, setLoading] = useState(true);

  const [tab, setTab] = useState<'active' | 'archived'>('active');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sort, setSort] = useState('createdAt,desc');
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<ProjectStatus>('PLANNED');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [ownerId, setOwnerId] = useState<number | ''>('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [archiveTarget, setArchiveTarget] = useState<Project | null>(null);
  const [archiving, setArchiving] = useState(false);

  // Copy / Clone Project Modal
  const [copyTarget, setCopyTarget] = useState<Project | null>(null);
  const [copyName, setCopyName] = useState('');
  const [copyOwnerId, setCopyOwnerId] = useState<number | ''>('');
  const [copyStartDate, setCopyStartDate] = useState('');
  const [copyIncludeMembers, setCopyIncludeMembers] = useState(true);
  const [copyIncludeTasks, setCopyIncludeTasks] = useState(true);
  const [copying, setCopying] = useState(false);

  const canCreate = hasPermission('PROJECT_CREATE');
  const canUpdate = hasPermission('PROJECT_UPDATE');
  const canArchive = hasPermission('PROJECT_ARCHIVE');
  const canViewAll = hasPermission('PROJECT_VIEW_ALL');

  const isOwnerOrAll = (p: Project) =>
    Boolean(currentUser && (p.owner.id === currentUser.id || canViewAll));

  const fetchProjects = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        archived: tab === 'archived' ? 'true' : 'false',
        page: String(page),
        size: '12',
        sort,
      });
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter !== 'ALL') params.set('status', statusFilter);

      const res = await apiFetch<PageResult<Project>>(`/projects?${params.toString()}`);
      setProjects(res.items);
      setTotalPages(Math.max(1, res.totalPages));
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to load projects', 'error');
    } finally {
      setLoading(false);
    }
  }, [tab, page, sort, search, statusFilter, showToast]);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  useEffect(() => {
    const opts: Array<{ id: number; fullName: string }> = currentUser
      ? [{ id: currentUser.id, fullName: `${currentUser.fullName} (You)` }]
      : [];
    if (hasPermission('USER_VIEW')) {
      apiFetch<PageResult<UserItem>>('/users?active=true&size=100')
        .then((res) => {
          setOwnerOptions([...opts, ...res.items.map((u) => ({ id: u.id, fullName: u.fullName }))]);
        })
        .catch(() => setOwnerOptions(opts));
    } else {
      setOwnerOptions(opts);
    }
  }, [currentUser, hasPermission]);

  useEffect(() => {
    if (lastLiveEvent && (lastLiveEvent.type === 'ready' || lastLiveEvent.resource === 'PROJECT')) {
      fetchProjects();
    }
  }, [lastLiveEvent, fetchProjects]);

  const openCreateModal = () => {
    setEditing(null);
    setName('');
    setDescription('');
    setStatus('PLANNED');
    setStartDate('');
    setEndDate('');
    setOwnerId(currentUser?.id || '');
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (p: Project) => {
    setEditing(p);
    setName(p.name);
    setDescription(p.description || '');
    setStatus(p.status);
    setStartDate(p.startDate || '');
    setEndDate(p.endDate || '');
    setOwnerId(p.owner.id);
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        description: description.trim() || null,
        status,
        startDate: startDate || null,
        endDate: endDate || null,
        ...(ownerId ? { ownerId: Number(ownerId) } : {}),
      };
      if (editing) {
        await apiFetch(`/projects/${editing.id}`, { method: 'PUT', body: payload });
        showToast('Project updated');
      } else {
        await apiFetch('/projects', { method: 'POST', body: payload });
        showToast('Project created');
      }
      setModalOpen(false);
      fetchProjects();
    } catch (err: unknown) {
      if (err instanceof ApiError && err.errors) {
        setFormError(Object.values(err.errors).join(', '));
      } else {
        setFormError(err instanceof Error ? err.message : 'Failed to save project');
      }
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
        body: { archived: !archiveTarget.archived },
      });
      showToast(`Project '${archiveTarget.name}' ${archiveTarget.archived ? 'restored' : 'archived'}`);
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
          <p className="text-sm text-slate-500">Manage projects, owners, teams, and delivery timelines.</p>
        </div>
        {canCreate && (
          <Button onClick={openCreateModal} className="bg-blue-600 hover:bg-blue-700">
            <Plus className="w-4 h-4" /> New Project
          </Button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-2xs">
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit">
          <button
            onClick={() => {
              setTab('active');
              setPage(0);
            }}
            className={`rounded-md px-3 py-1 text-xs font-medium cursor-pointer ${
              tab === 'active' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
            }`}
          >
            Active
          </button>
          <button
            onClick={() => {
              setTab('archived');
              setPage(0);
            }}
            className={`rounded-md px-3 py-1 text-xs font-medium cursor-pointer ${
              tab === 'archived' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
            }`}
          >
            Archived
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 flex-1 sm:max-w-xl">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              placeholder="Search projects..."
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
            <option value="PLANNED">Planned</option>
            <option value="ACTIVE">Active</option>
            <option value="ON_HOLD">On Hold</option>
            <option value="COMPLETED">Completed</option>
          </select>
          <select
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPage(0);
            }}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white"
          >
            <option value="createdAt,desc">Newest</option>
            <option value="name,asc">Name (A-Z)</option>
            <option value="endDate,asc">End Date</option>
          </select>
        </div>
      </div>

      {loading ? (
        <PageLoader label="Loading projects..." />
      ) : projects.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="w-6 h-6" />}
          title={tab === 'archived' ? 'No archived projects' : 'No projects found'}
          description="Try adjusting your filters or create a new project."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {projects.map((p) => {
              const manageable = isOwnerOrAll(p);
              return (
                <div
                  key={p.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-2xs hover:border-slate-300"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <Badge variant={STATUS_BADGE[p.status]}>{p.status.replace('_', ' ')}</Badge>
                      <div className="flex items-center gap-1">
                        {canCreate && (
                          <button
                            onClick={() => {
                              setCopyTarget(p);
                              setCopyName(`${p.name} (Copy)`);
                              setCopyOwnerId(currentUser?.id || p.owner.id);
                              setCopyStartDate(p.startDate || '');
                              setCopyIncludeMembers(true);
                              setCopyIncludeTasks(true);
                            }}
                            title="Clone / Copy project"
                            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-blue-600 cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {canUpdate && manageable && !p.archived && (
                          <button
                            onClick={() => openEditModal(p)}
                            title="Edit project"
                            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {canArchive && manageable && (
                          <button
                            onClick={() => setArchiveTarget(p)}
                            title={p.archived ? 'Restore project' : 'Archive project'}
                            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-600 cursor-pointer"
                          >
                            {p.archived ? (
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
                      className="mt-2.5 block text-base font-semibold text-slate-900 hover:text-blue-600"
                    >
                      {p.name}
                    </Link>
                    <p className="mt-1 text-xs text-slate-500 line-clamp-2 min-h-[32px]">
                      {p.description || 'No description provided.'}
                    </p>

                    {(p.startDate || p.endDate) && (
                      <div className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-500">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>
                          {p.startDate || 'TBD'} → {p.endDate || 'TBD'}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
                    <div className="flex items-center gap-1.5">
                      <Avatar name={p.owner.fullName} color="#2563EB" size="xs" />
                      <span className="truncate max-w-[140px]">{p.owner.fullName}</span>
                    </div>
                    <Link
                      to={`/projects/${p.id}`}
                      className="font-medium text-blue-600 hover:text-blue-700"
                    >
                      Open →
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 text-xs text-slate-600">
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
        </>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Project: ${editing.name}` : 'Create Project'}
        maxWidth="lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {formError}
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Project Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="PLANNED">Planned</option>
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
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">End Date</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          {ownerOptions.length > 0 && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Project Owner</label>
              <select
                value={ownerId}
                onChange={(e) => setOwnerId(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                {ownerOptions.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.fullName}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving} className="bg-blue-600 hover:bg-blue-700">
              {editing ? 'Save Project' : 'Create Project'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Clone / Copy Project Modal */}
      <Modal
        open={Boolean(copyTarget)}
        onClose={() => setCopyTarget(null)}
        title={`Clone Project: ${copyTarget?.name || ''}`}
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!copyTarget) return;
            setCopying(true);
            try {
              await apiFetch(`/projects/${copyTarget.id}/copy`, {
                method: 'POST',
                body: {
                  name: copyName.trim(),
                  ...(copyOwnerId ? { ownerId: Number(copyOwnerId) } : {}),
                  ...(copyStartDate ? { startDate: copyStartDate } : {}),
                  includeMembers: copyIncludeMembers,
                  includeTasks: copyIncludeTasks,
                },
              });
              showToast('Project cloned successfully');
              setCopyTarget(null);
              fetchProjects();
            } catch (err: unknown) {
              showToast(err instanceof Error ? err.message : 'Failed to clone project', 'error');
            } finally {
              setCopying(false);
            }
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">New Project Name</label>
            <input
              type="text"
              value={copyName}
              onChange={(e) => setCopyName(e.target.value)}
              required
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {ownerOptions.length > 0 && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Owner</label>
                <select
                  value={copyOwnerId}
                  onChange={(e) => setCopyOwnerId(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  {ownerOptions.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.fullName}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Start Date (optional)</label>
              <input
                type="date"
                value={copyStartDate}
                onChange={(e) => setCopyStartDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex flex-col gap-2.5 text-xs text-slate-700">
            <div className="inline-flex items-center gap-2.5">
              <ToggleSwitch
                checked={copyIncludeMembers}
                onChange={setCopyIncludeMembers}
                size="sm"
                label="Include team members"
              />
              <span>Include team members</span>
            </div>
            <div className="inline-flex items-center gap-2.5">
              <ToggleSwitch
                checked={copyIncludeTasks}
                onChange={setCopyIncludeTasks}
                size="sm"
                label="Include milestones and tasks"
              />
              <span>Include milestones &amp; tasks (copied as TODO without assignees)</span>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCopyTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={copying} className="bg-blue-600 hover:bg-blue-700">
              <Copy className="w-3.5 h-3.5" /> Clone Project
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={handleArchive}
        loading={archiving}
        variant={archiveTarget?.archived ? 'primary' : 'danger'}
        confirmLabel={archiveTarget?.archived ? 'Restore' : 'Archive'}
        title={archiveTarget?.archived ? 'Restore Project' : 'Archive Project'}
        description={
          archiveTarget?.archived
            ? `Restore '${archiveTarget?.name}'?`
            : `Archive '${archiveTarget?.name}'? Archived projects become read-only.`
        }
      />
    </div>
  );
};
