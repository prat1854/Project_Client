import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Shield, Pencil, Power, Users, KeyRound, Lock } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { RoleSummary } from '../types';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { PageLoader } from '../components/ui/Spinner';

export const RolesPage: React.FC = () => {
  const { user: currentUser, hasPermission } = useAuth();
  const { showToast } = useToast();

  const [roles, setRoles] = useState<RoleSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<RoleSummary | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [level, setLevel] = useState(5);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [statusTarget, setStatusTarget] = useState<RoleSummary | null>(null);
  const [toggling, setToggling] = useState(false);

  const canCreate = hasPermission('roles', 'create');
  const canEdit = hasPermission('roles', 'edit');
  const minAllowedLevel = (currentUser?.role.level ?? 1) + 1;

  const fetchRoles = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ roles: RoleSummary[] }>('/roles');
      setRoles(res.roles);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to load roles', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchRoles();
  }, [fetchRoles]);

  const canManageRole = (role: RoleSummary) => {
    if (!currentUser) return false;
    return role.id !== currentUser.roleId && role.level > currentUser.role.level;
  };

  const openCreateModal = () => {
    setEditingRole(null);
    setName('');
    setDescription('');
    setLevel(Math.max(minAllowedLevel, 5));
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (role: RoleSummary) => {
    setEditingRole(role);
    setName(role.name);
    setDescription(role.description || '');
    setLevel(role.level);
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (name.trim().length < 2) {
      setFormError('Role name must be at least 2 characters.');
      return;
    }
    if (level < minAllowedLevel) {
      setFormError(`Authority level must be strictly below your own (>= ${minAllowedLevel}).`);
      return;
    }

    setSaving(true);
    try {
      if (editingRole) {
        await apiFetch(`/roles/${editingRole.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            name: name.trim(),
            description: description.trim(),
            level: Number(level),
          }),
        });
        showToast('Role updated successfully');
      } else {
        await apiFetch('/roles', {
          method: 'POST',
          body: JSON.stringify({
            name: name.trim(),
            description: description.trim(),
            level: Number(level),
          }),
        });
        showToast('Custom role created successfully');
      }
      setModalOpen(false);
      fetchRoles();
    } catch (err: unknown) {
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
        body: JSON.stringify({ isActive: !statusTarget.isActive }),
      });
      showToast(
        `Role '${statusTarget.name}' ${statusTarget.isActive ? 'deactivated' : 'activated'}`
      );
      setStatusTarget(null);
      fetchRoles();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to update role status', 'error');
    } finally {
      setToggling(false);
    }
  };

  if (loading) return <PageLoader label="Loading role hierarchy..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Dynamic Role Hierarchy
          </h1>
          <p className="text-sm text-slate-500">
            Lower numerical levels represent higher authority. You can manage roles strictly below Level {currentUser?.role.level}.
          </p>
        </div>
        {canCreate && (
          <Button onClick={openCreateModal}>
            <Plus className="w-4 h-4" />
            Create Custom Role
          </Button>
        )}
      </div>

      {/* Role Hierarchy List */}
      <div className="space-y-3">
        {roles.map((role) => {
          const manageable = canManageRole(role);
          const isOwnRole = role.id === currentUser?.roleId;

          return (
            <div
              key={role.id}
              className={`rounded-xl border bg-white p-4 shadow-2xs transition-colors ${
                role.isActive ? 'border-slate-200' : 'border-slate-200 bg-slate-50/70 opacity-75'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700 font-bold text-sm border border-indigo-100">
                    L{role.level}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-slate-900">{role.name}</h3>
                      {role.isSystem && <Badge variant="neutral">System</Badge>}
                      {isOwnRole && <Badge variant="indigo">Your Role</Badge>}
                      <Badge variant={role.isActive ? 'emerald' : 'rose'}>
                        {role.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {role.description || 'Custom organizational role'}
                    </p>
                    <div className="mt-2 flex items-center gap-4 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3.5 h-3.5 text-slate-400" />
                        {role._count?.users ?? 0} users
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <KeyRound className="w-3.5 h-3.5 text-slate-400" />
                        {role._count?.permissions ?? 0} permissions
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {canEdit && manageable ? (
                    <>
                      <Button variant="secondary" size="sm" onClick={() => openEditModal(role)}>
                        <Pencil className="w-3.5 h-3.5" />
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setStatusTarget(role)}
                        className={
                          role.isActive
                            ? 'text-rose-600 hover:text-rose-700'
                            : 'text-emerald-600 hover:text-emerald-700'
                        }
                      >
                        <Power className="w-3.5 h-3.5" />
                        {role.isActive ? 'Deactivate' : 'Activate'}
                      </Button>
                    </>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs text-slate-400 px-2">
                      <Lock className="w-3.5 h-3.5" />
                      {isOwnRole ? 'Self-locked' : 'Higher/Equal Authority'}
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Create/Edit Role Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingRole ? `Edit Role: ${editingRole.name}` : 'Create Custom Role'}
        subtitle={`Authority level must be >= ${minAllowedLevel} (strictly below your Level ${currentUser?.role.level}).`}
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
              placeholder="e.g. QA Lead, Contractor"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Authority Level (Lower number = Higher authority)
            </label>
            <input
              type="number"
              min={minAllowedLevel}
              max={100}
              value={level}
              onChange={(e) => setLevel(parseInt(e.target.value, 10) || minAllowedLevel)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              required
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Minimum allowed level for you: {minAllowedLevel}
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what this role is responsible for..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              <Shield className="w-3.5 h-3.5" />
              {editingRole ? 'Save Changes' : 'Create Role'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(statusTarget)}
        onClose={() => setStatusTarget(null)}
        onConfirm={handleToggleStatus}
        loading={toggling}
        variant={statusTarget?.isActive ? 'danger' : 'primary'}
        confirmLabel={statusTarget?.isActive ? 'Deactivate' : 'Activate'}
        title={statusTarget?.isActive ? 'Deactivate Role' : 'Activate Role'}
        description={
          statusTarget?.isActive
            ? `Deactivating '${statusTarget?.name}' will block users assigned to this role from accessing the workspace until reactivated.`
            : `Reactivate '${statusTarget?.name}'?`
        }
      />
    </div>
  );
};
