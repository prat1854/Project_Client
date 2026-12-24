import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Shield, Pencil, Power, KeyRound, Check } from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api';
import type { PageResult, Permission, Role } from '../types';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { PageLoader } from '../components/ui/Spinner';

export const RolesPage: React.FC = () => {
  const { user: currentUser, hasPermission, refreshUser, lastLiveEvent } = useAuth();
  const { showToast } = useToast();

  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<Role | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [level, setLevel] = useState(4);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [statusTarget, setStatusTarget] = useState<Role | null>(null);
  const [toggling, setToggling] = useState(false);

  // Permissions Modal
  const [permRole, setPermRole] = useState<Role | null>(null);
  const [groupedPerms, setGroupedPerms] = useState<Record<string, Permission[]>>({});
  const [rolePermIds, setRolePermIds] = useState<Set<number>>(new Set());
  const [loadingPerms, setLoadingPerms] = useState(false);
  const [togglingPermId, setTogglingPermId] = useState<number | null>(null);

  const canView = hasPermission('ROLE_VIEW');
  const canCreate = hasPermission('ROLE_CREATE');
  const canUpdate = hasPermission('ROLE_UPDATE');
  const canStatus = hasPermission('ROLE_STATUS');
  const canManagePerms = hasPermission('ROLE_PERMISSION_MANAGE');
  const minAllowedLevel = (currentUser?.level ?? 1) + 1;

  const fetchRoles = useCallback(async () => {
    if (!canView) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch<PageResult<Role>>('/roles?page=0&size=100');
      setRoles(res.items);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to load roles', 'error');
    } finally {
      setLoading(false);
    }
  }, [canView, showToast]);

  useEffect(() => {
    fetchRoles();
  }, [fetchRoles]);

  useEffect(() => {
    if (lastLiveEvent && (lastLiveEvent.type === 'ready' || lastLiveEvent.resource === 'ROLE')) {
      fetchRoles();
    }
  }, [lastLiveEvent, fetchRoles]);

  const openCreateModal = () => {
    setEditingRole(null);
    setName('');
    setDescription('');
    setLevel(Math.max(minAllowedLevel, 4));
    setFormErrors({});
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (role: Role) => {
    setEditingRole(role);
    setName(role.name);
    setDescription(role.description || '');
    setLevel(role.level);
    setFormErrors({});
    setFormError('');
    setModalOpen(true);
  };

  const openPermissionsModal = async (role: Role) => {
    setPermRole(role);
    setLoadingPerms(true);
    try {
      const [allGrouped, assigned] = await Promise.all([
        apiFetch<Record<string, Permission[]>>('/permissions'),
        apiFetch<Permission[]>(`/roles/${role.id}/permissions`),
      ]);
      setGroupedPerms(allGrouped);
      setRolePermIds(new Set(assigned.map((p) => p.id)));
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to load role permissions', 'error');
      setPermRole(null);
    } finally {
      setLoadingPerms(false);
    }
  };

  const handleTogglePermission = async (perm: Permission) => {
    if (!permRole || !canManagePerms || !hasPermission(perm.code)) return;
    setTogglingPermId(perm.id);
    try {
      if (rolePermIds.has(perm.id)) {
        await apiFetch(`/roles/${permRole.id}/permissions/${perm.id}`, { method: 'DELETE' });
        setRolePermIds((prev) => {
          const next = new Set(prev);
          next.delete(perm.id);
          return next;
        });
        showToast(`Revoked ${perm.code}`);
      } else {
        const updated = await apiFetch<Permission[]>(`/roles/${permRole.id}/permissions`, {
          method: 'POST',
          body: { permissionIds: [perm.id] },
        });
        setRolePermIds(new Set(updated.map((p) => p.id)));
        showToast(`Assigned ${perm.code}`);
      }
      refreshUser();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to update permission', 'error');
    } finally {
      setTogglingPermId(null);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFormErrors({});
    if (level <= (currentUser?.level ?? 1)) {
      setFormErrors({ level: `Level must be greater than your own (${currentUser?.level ?? 1}).` });
      return;
    }
    setSaving(true);
    try {
      if (editingRole) {
        await apiFetch(`/roles/${editingRole.id}`, {
          method: 'PUT',
          body: { name: name.trim(), description: description.trim(), level: Number(level) },
        });
        showToast('Role updated');
      } else {
        await apiFetch('/roles', {
          method: 'POST',
          body: { name: name.trim(), description: description.trim(), level: Number(level) },
        });
        showToast('Role created');
      }
      setModalOpen(false);
      fetchRoles();
    } catch (err: unknown) {
      if (err instanceof ApiError && err.errors) {
        setFormErrors(err.errors);
      }
      setFormError(err instanceof Error ? err.message : 'Failed to save role');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async () => {
    if (!statusTarget) return;
    setToggling(true);
    try {
      await apiFetch(`/roles/${statusTarget.id}/status`, {
        method: 'PATCH',
        body: { active: !statusTarget.active },
      });
      showToast(`Role '${statusTarget.name}' ${statusTarget.active ? 'deactivated' : 'activated'}`);
      setStatusTarget(null);
      fetchRoles();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to update role status', 'error');
    } finally {
      setToggling(false);
    }
  };

  if (loading) return <PageLoader label="Loading roles..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Dynamic Roles &amp; Permissions
          </h1>
          <p className="text-sm text-slate-500">
            Roles strictly below your Level {currentUser?.level} authority (1 is highest).
          </p>
        </div>
        {canCreate && (
          <Button onClick={openCreateModal} className="bg-blue-600 hover:bg-blue-700">
            <Plus className="w-4 h-4" /> Create Role
          </Button>
        )}
      </div>

      {!canView ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
          You have permission to create roles, but do not hold <code className="font-mono">ROLE_VIEW</code> to list existing roles.
        </div>
      ) : (
        <div className="space-y-3">
          {roles.map((role) => (
            <div
              key={role.id}
              className={`rounded-xl border bg-white p-4 shadow-2xs ${
                role.active ? 'border-slate-200' : 'border-slate-200 bg-slate-50/70 opacity-75'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700 font-bold text-sm border border-blue-100">
                    L{role.level}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-slate-900">{role.name}</h3>
                      <Badge variant={role.active ? 'emerald' : 'rose'}>
                        {role.active ? 'Active' : 'Inactive'}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {role.description || 'Custom organizational role'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => openPermissionsModal(role)}
                  >
                    <KeyRound className="w-3.5 h-3.5" /> Permissions
                  </Button>
                  {canUpdate && (
                    <Button variant="secondary" size="sm" onClick={() => openEditModal(role)}>
                      <Pencil className="w-3.5 h-3.5" /> Edit
                    </Button>
                  )}
                  {canStatus && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setStatusTarget(role)}
                      className={role.active ? 'text-rose-600' : 'text-emerald-600'}
                    >
                      <Power className="w-3.5 h-3.5" />
                      {role.active ? 'Deactivate' : 'Activate'}
                    </Button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Role Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingRole ? `Edit Role: ${editingRole.name}` : 'Create Role'}
        subtitle={`Authority level must be >= ${minAllowedLevel}.`}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {formError}
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Role Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              required
            />
            {formErrors.name && <p className="mt-1 text-[11px] text-rose-600">{formErrors.name}</p>}
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Authority Level (Lower = Higher Authority)
            </label>
            <input
              type="number"
              min={minAllowedLevel}
              value={level}
              onChange={(e) => setLevel(parseInt(e.target.value, 10) || minAllowedLevel)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              required
            />
            {formErrors.level && <p className="mt-1 text-[11px] text-rose-600">{formErrors.level}</p>}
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
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving} className="bg-blue-600 hover:bg-blue-700">
              <Shield className="w-3.5 h-3.5" />
              {editingRole ? 'Save Changes' : 'Create Role'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Role Permissions Modal */}
      <Modal
        open={Boolean(permRole)}
        onClose={() => setPermRole(null)}
        title={`Permissions — ${permRole?.name || ''} (Level ${permRole?.level || ''})`}
        subtitle={
          canManagePerms
            ? 'Toggle permissions below. You can only assign permissions you hold yourself.'
            : 'Read-only view (ROLE_PERMISSION_MANAGE required to modify).'
        }
        maxWidth="lg"
      >
        {loadingPerms ? (
          <PageLoader label="Loading permissions..." />
        ) : (
          <div className="space-y-4">
            {Object.entries(groupedPerms).map(([modName, perms]) => (
              <div key={modName} className="rounded-lg border border-slate-200 overflow-hidden">
                <div className="bg-slate-50 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-slate-600 border-b border-slate-200">
                  {modName}
                </div>
                <div className="divide-y divide-slate-100">
                  {perms.map((p) => {
                    const checked = rolePermIds.has(p.id);
                    const allowed = canManagePerms && hasPermission(p.code);
                    return (
                      <label
                        key={p.id}
                        className={`flex items-center justify-between px-4 py-2.5 text-xs ${
                          allowed ? 'cursor-pointer hover:bg-slate-50' : 'opacity-60'
                        }`}
                      >
                        <div>
                          <span className="font-mono font-semibold text-slate-900">{p.code}</span>
                          <p className="text-slate-500">{p.description}</p>
                        </div>
                        <button
                          type="button"
                          disabled={!allowed || togglingPermId === p.id}
                          onClick={() => handleTogglePermission(p)}
                          className={`inline-flex h-5 w-5 items-center justify-center rounded border transition-colors ${
                            checked
                              ? 'border-blue-600 bg-blue-600 text-white'
                              : 'border-slate-300 bg-white text-transparent'
                          } ${allowed ? 'cursor-pointer' : 'cursor-not-allowed'}`}
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(statusTarget)}
        onClose={() => setStatusTarget(null)}
        onConfirm={handleToggleStatus}
        loading={toggling}
        variant={statusTarget?.active ? 'danger' : 'primary'}
        confirmLabel={statusTarget?.active ? 'Deactivate' : 'Activate'}
        title={statusTarget?.active ? 'Deactivate Role' : 'Activate Role'}
        description={`Change status of '${statusTarget?.name}'? Note: a role with assigned users cannot be deactivated.`}
      />
    </div>
  );
};
