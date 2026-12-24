import React, { useCallback, useEffect, useState } from 'react';
import { Check, KeyRound } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { PageResult, Permission, Role } from '../types';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { PageLoader } from '../components/ui/Spinner';

export const PermissionsPage: React.FC = () => {
  const { hasPermission, refreshUser, lastLiveEvent } = useAuth();
  const { showToast } = useToast();

  const [roles, setRoles] = useState<Role[]>([]);
  const [groupedPerms, setGroupedPerms] = useState<Record<string, Permission[]>>({});
  const [selectedRoleId, setSelectedRoleId] = useState<number | null>(null);
  const [rolePermIds, setRolePermIds] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(true);
  const [togglingId, setTogglingId] = useState<number | null>(null);

  const canManage = hasPermission('ROLE_PERMISSION_MANAGE');

  const loadBase = useCallback(async () => {
    setLoading(true);
    try {
      const [rolesRes, permsRes] = await Promise.all([
        apiFetch<PageResult<Role>>('/roles?page=0&size=100'),
        apiFetch<Record<string, Permission[]>>('/permissions'),
      ]);
      setRoles(rolesRes.items);
      setGroupedPerms(permsRes);
      if (rolesRes.items.length > 0 && selectedRoleId === null) {
        setSelectedRoleId(rolesRes.items[0].id);
      }
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to load permissions', 'error');
    } finally {
      setLoading(false);
    }
  }, [selectedRoleId, showToast]);

  const loadRolePerms = useCallback(async (roleId: number) => {
    try {
      const perms = await apiFetch<Permission[]>(`/roles/${roleId}/permissions`);
      setRolePermIds(new Set(perms.map((p) => p.id)));
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to load role permissions', 'error');
    }
  }, [showToast]);

  useEffect(() => {
    loadBase();
  }, [loadBase]);

  useEffect(() => {
    if (selectedRoleId !== null) {
      loadRolePerms(selectedRoleId);
    }
  }, [selectedRoleId, loadRolePerms]);

  useEffect(() => {
    if (lastLiveEvent && (lastLiveEvent.type === 'ready' || lastLiveEvent.resource === 'ROLE')) {
      if (selectedRoleId !== null) loadRolePerms(selectedRoleId);
    }
  }, [lastLiveEvent, selectedRoleId, loadRolePerms]);

  const handleToggle = async (perm: Permission) => {
    if (!canManage || selectedRoleId === null || !hasPermission(perm.code)) return;
    setTogglingId(perm.id);
    try {
      const isAssigned = rolePermIds.has(perm.id);
      if (isAssigned) {
        await apiFetch(`/roles/${selectedRoleId}/permissions/${perm.id}`, {
          method: 'DELETE',
        });
        setRolePermIds((prev) => {
          const next = new Set(prev);
          next.delete(perm.id);
          return next;
        });
        showToast(`Revoked ${perm.code}`);
      } else {
        const updated = await apiFetch<Permission[]>(`/roles/${selectedRoleId}/permissions`, {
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
      setTogglingId(null);
    }
  };

  if (loading) return <PageLoader label="Loading permissions..." />;

  const selectedRole = roles.find((r) => r.id === selectedRoleId) || null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">
          Permissions Management
        </h1>
        <p className="text-sm text-slate-500">
          Assign or revoke permissions for roles below your level. You can only grant permissions you hold.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-2xs h-fit">
          <p className="px-2 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Select Role
          </p>
          <div className="space-y-1">
            {roles.map((r) => (
              <button
                key={r.id}
                onClick={() => setSelectedRoleId(r.id)}
                className={`w-full rounded-lg px-3 py-2 text-left text-sm transition-colors cursor-pointer ${
                  r.id === selectedRoleId
                    ? 'bg-blue-50 text-blue-700 font-medium'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className="truncate">{r.name}</div>
                <div className="text-[11px] text-slate-400">Level {r.level}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-3 space-y-4">
          {selectedRole && (
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-blue-600" />
              <span className="text-sm font-semibold text-slate-900">
                {selectedRole.name} (Level {selectedRole.level})
              </span>
              <span className="ml-auto text-xs text-slate-500">
                {rolePermIds.size} permissions assigned
              </span>
            </div>
          )}

          {Object.entries(groupedPerms).map(([modName, perms]) => (
            <div
              key={modName}
              className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden"
            >
              <div className="border-b border-slate-200 bg-slate-50 px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-slate-600">
                {modName}
              </div>
              <div className="divide-y divide-slate-100">
                {perms.map((p) => {
                  const checked = rolePermIds.has(p.id);
                  const allowed = canManage && hasPermission(p.code);
                  return (
                    <div
                      key={p.id}
                      className="flex items-center justify-between px-5 py-3 hover:bg-slate-50/50"
                    >
                      <div>
                        <p className="text-xs font-mono font-semibold text-slate-900">{p.code}</p>
                        <p className="text-xs text-slate-500">{p.description}</p>
                      </div>
                      <button
                        type="button"
                        disabled={!allowed || togglingId === p.id}
                        onClick={() => handleToggle(p)}
                        className={`inline-flex h-5 w-5 items-center justify-center rounded border transition-colors ${
                          checked
                            ? 'border-blue-600 bg-blue-600 text-white'
                            : 'border-slate-300 bg-white text-transparent'
                        } ${allowed ? 'cursor-pointer hover:border-blue-500' : 'opacity-40 cursor-not-allowed'}`}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
