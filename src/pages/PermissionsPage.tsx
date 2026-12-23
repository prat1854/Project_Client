import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Lock, Save, Check, KeyRound } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { Permission, RoleWithPermissions } from '../types';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { PageLoader } from '../components/ui/Spinner';

const ALL_ACTIONS = ['view', 'create', 'edit', 'delete', 'assign'] as const;

const MODULE_LABELS: Record<string, string> = {
  dashboard: 'Dashboard',
  users: 'User Management',
  roles: 'Role Management',
  permissions: 'Permissions Management',
  projects: 'Project Management',
  tasks: 'Task Management',
};

export const PermissionsPage: React.FC = () => {
  const { user: currentUser, hasPermission, refreshUser } = useAuth();
  const { showToast } = useToast();

  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [roles, setRoles] = useState<RoleWithPermissions[]>([]);
  const [selectedRoleId, setSelectedRoleId] = useState<string>('');
  const [draftPermIds, setDraftPermIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const canAssign = hasPermission('permissions', 'assign');

  const fetchMatrix = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{
        permissions: Permission[];
        roles: RoleWithPermissions[];
      }>('/permissions');
      setPermissions(res.permissions);
      setRoles(res.roles);

      if (res.roles.length > 0) {
        const defaultRole =
          res.roles.find((r) => currentUser && r.level > currentUser.role.level) || res.roles[0];
        setSelectedRoleId((prev) => prev || defaultRole.id);
      }
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to load permissions', 'error');
    } finally {
      setLoading(false);
    }
  }, [currentUser, showToast]);

  useEffect(() => {
    fetchMatrix();
  }, [fetchMatrix]);

  const selectedRole = useMemo(
    () => roles.find((r) => r.id === selectedRoleId) || null,
    [roles, selectedRoleId]
  );

  useEffect(() => {
    if (selectedRole) {
      setDraftPermIds(new Set(selectedRole.permissionIds));
    }
  }, [selectedRole]);

  const modules = useMemo(() => {
    const map = new Map<string, Map<string, Permission>>();
    for (const p of permissions) {
      if (!map.has(p.module)) map.set(p.module, new Map());
      map.get(p.module)!.set(p.action, p);
    }
    return Array.from(map.entries());
  }, [permissions]);

  const isRoleEditable = Boolean(
    selectedRole &&
      currentUser &&
      canAssign &&
      selectedRole.id !== currentUser.roleId &&
      selectedRole.level > currentUser.role.level
  );

  const actorHasPerm = (perm: Permission) => {
    if (!currentUser?.permissions) return false;
    return currentUser.permissions.includes(`${perm.module}:${perm.action}`);
  };

  const togglePermission = (perm: Permission) => {
    if (!isRoleEditable || !actorHasPerm(perm)) return;
    setDraftPermIds((prev) => {
      const next = new Set(prev);
      if (next.has(perm.id)) next.delete(perm.id);
      else next.add(perm.id);
      return next;
    });
  };

  const hasChanges = useMemo(() => {
    if (!selectedRole) return false;
    if (draftPermIds.size !== selectedRole.permissionIds.length) return true;
    return selectedRole.permissionIds.some((id) => !draftPermIds.has(id));
  }, [selectedRole, draftPermIds]);

  const handleSave = async () => {
    if (!selectedRole || !isRoleEditable) return;
    setSaving(true);
    try {
      const permissionIds = Array.from(draftPermIds);
      await apiFetch(`/permissions/role/${selectedRole.id}`, {
        method: 'PUT',
        body: JSON.stringify({ permissionIds }),
      });
      setRoles((prev) =>
        prev.map((r) => (r.id === selectedRole.id ? { ...r, permissionIds } : r))
      );
      await refreshUser();
      showToast(`Permissions updated for ${selectedRole.name}`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to update permissions', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <PageLoader label="Loading permission matrix..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Permissions Management
          </h1>
          <p className="text-sm text-slate-500">
            Configure module-level permissions per role. You can only modify roles strictly below Level {currentUser?.role.level} and grant permissions you possess.
          </p>
        </div>
        {isRoleEditable && (
          <Button onClick={handleSave} loading={saving} disabled={!hasChanges}>
            <Save className="w-4 h-4" />
            Save Permissions
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Role Selector */}
        <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-2xs h-fit">
          <p className="px-2 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Select Role
          </p>
          <div className="space-y-1">
            {roles.map((r) => {
              const selected = r.id === selectedRoleId;
              const locked = !currentUser || r.level <= currentUser.role.level || r.id === currentUser.roleId;
              return (
                <button
                  key={r.id}
                  onClick={() => setSelectedRoleId(r.id)}
                  className={`w-full flex items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors cursor-pointer ${
                    selected
                      ? 'bg-indigo-50 text-indigo-700 font-medium'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="truncate">{r.name}</div>
                    <div className="text-[11px] text-slate-400">
                      Level {r.level} · {r.permissionIds.length} perms
                    </div>
                  </div>
                  {locked && <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Permission Matrix */}
        <div className="lg:col-span-3 rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
          {selectedRole ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5 bg-slate-50/60">
                <div className="flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-indigo-600" />
                  <h2 className="text-sm font-semibold text-slate-900">
                    {selectedRole.name} (Level {selectedRole.level})
                  </h2>
                  {!isRoleEditable && (
                    <Badge variant="amber">
                      <Lock className="w-3 h-3" /> Read-only
                    </Badge>
                  )}
                </div>
                <span className="text-xs text-slate-500">
                  {draftPermIds.size} of {permissions.length} permissions enabled
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Module</th>
                      {ALL_ACTIONS.map((action) => (
                        <th key={action} className="px-4 py-3 text-center">
                          {action}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {modules.map(([modName, actionMap]) => (
                      <tr key={modName} className="hover:bg-slate-50/50">
                        <td className="px-5 py-3.5 font-medium text-slate-900">
                          {MODULE_LABELS[modName] || modName}
                        </td>
                        {ALL_ACTIONS.map((action) => {
                          const perm = actionMap.get(action);
                          if (!perm) {
                            return (
                              <td key={action} className="px-4 py-3.5 text-center text-slate-300">
                                —
                              </td>
                            );
                          }

                          const checked = draftPermIds.has(perm.id);
                          const actorCanToggle = isRoleEditable && actorHasPerm(perm);

                          return (
                            <td key={action} className="px-4 py-3.5 text-center">
                              <button
                                type="button"
                                disabled={!actorCanToggle}
                                onClick={() => togglePermission(perm)}
                                title={
                                  !isRoleEditable
                                    ? 'This role cannot be edited at your authority level'
                                    : !actorHasPerm(perm)
                                    ? 'You do not possess this permission'
                                    : `Toggle ${modName}:${action}`
                                }
                                className={`inline-flex h-5 w-5 items-center justify-center rounded border transition-colors ${
                                  checked
                                    ? 'border-indigo-600 bg-indigo-600 text-white'
                                    : 'border-slate-300 bg-white text-transparent'
                                } ${
                                  actorCanToggle
                                    ? 'cursor-pointer hover:border-indigo-500'
                                    : 'opacity-50 cursor-not-allowed'
                                }`}
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <div className="p-8 text-center text-sm text-slate-500">
              Select a role to view or configure its permissions.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
