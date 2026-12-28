import React, { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  Search,
  UserCheck,
  UserX,
  Pencil,
  KeyRound,
  Building2,
  Shield,
  Users as UsersIcon,
  Sliders,
} from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api';
import type {
  Department,
  PageResult,
  Permission,
  Role,
  ShiftItem,
  UserHandoverSummary,
  UserItem,
} from '../types';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Button } from '../components/ui/Button';
import { Avatar } from '../components/ui/Avatar';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState, PageLoader } from '../components/ui/Spinner';
import { ToggleSwitch } from '../components/ui/ToggleSwitch';

const PASSWORD_REGEX = /^(?=.*[A-Za-z])(?=.*\d).{8,72}$/;

export const UsersPage: React.FC = () => {
  const { user: currentUser, hasPermission, lastLiveEvent } = useAuth();
  const { showToast } = useToast();

  const [users, setUsers] = useState<UserItem[]>([]);
  const [managerPool, setManagerPool] = useState<UserItem[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [shifts, setShifts] = useState<ShiftItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');
  const [sort, setSort] = useState('fullName,asc');
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  // Create / Edit User Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<UserItem | null>(null);
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [roleId, setRoleId] = useState<number | ''>('');
  const [createDeptId, setCreateDeptId] = useState<number | ''>('');
  const [createManagerId, setCreateManagerId] = useState<number | ''>('');
  const [createShiftId, setCreateShiftId] = useState<number | ''>('');
  const [createJoiningDate, setCreateJoiningDate] = useState('');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  // Employment Modal
  const [empTarget, setEmpTarget] = useState<UserItem | null>(null);
  const [empDeptId, setEmpDeptId] = useState<number | ''>('');
  const [empManagerId, setEmpManagerId] = useState<number | ''>('');
  const [empShiftId, setEmpShiftId] = useState<number | ''>('');
  const [empJoiningDate, setEmpJoiningDate] = useState('');
  const [savingEmp, setSavingEmp] = useState(false);

  // Role Modal
  const [roleTarget, setRoleTarget] = useState<UserItem | null>(null);
  const [newRoleId, setNewRoleId] = useState<number | ''>('');
  const [savingRole, setSavingRole] = useState(false);

  // Reset Password Modal
  const [pwTarget, setPwTarget] = useState<UserItem | null>(null);
  const [resetPw, setResetPw] = useState('');
  const [resetPwErr, setResetPwErr] = useState('');
  const [savingPw, setSavingPw] = useState(false);

  // Status Confirm & Handover
  const [statusTarget, setStatusTarget] = useState<UserItem | null>(null);
  const [handoverData, setHandoverData] = useState<UserHandoverSummary | null>(null);
  const [loadingHandover, setLoadingHandover] = useState(false);
  const [tasksTo, setTasksTo] = useState<number | ''>('');
  const [projectsTo, setProjectsTo] = useState<number | ''>('');
  const [teamTo, setTeamTo] = useState<number | ''>('');
  const [ignoreOpenWork, setIgnoreOpenWork] = useState(false);
  const [toggling, setToggling] = useState(false);

  // Per-user Permission Overrides (USER_ACCESS_MANAGE)
  const [accessTarget, setAccessTarget] = useState<UserItem | null>(null);
  const [allGroupedPerms, setAllGroupedPerms] = useState<Record<string, Permission[]>>({});
  const [givenIds, setGivenIds] = useState<number[]>([]);
  const [takenIds, setTakenIds] = useState<number[]>([]);
  const [loadingAccess, setLoadingAccess] = useState(false);
  const [savingAccess, setSavingAccess] = useState(false);

  const canView = hasPermission('USER_VIEW');
  const canCreate = hasPermission('USER_CREATE');
  const canUpdate = hasPermission('USER_UPDATE');
  const canStatus = hasPermission('USER_STATUS');
  const canAccessManage = hasPermission('USER_ACCESS_MANAGE');
  const canViewRoles = hasPermission('ROLE_VIEW');

  const fetchUsers = useCallback(async () => {
    if (!canView) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        size: '20',
        sort,
      });
      if (search.trim()) params.set('search', search.trim());
      if (roleFilter) params.set('roleId', roleFilter);
      if (deptFilter) params.set('departmentId', deptFilter);
      if (activeFilter !== 'all') params.set('active', activeFilter);

      const res = await apiFetch<PageResult<UserItem>>(`/users?${params.toString()}`);
      setUsers(res.items);
      setTotalItems(res.totalItems);
      setTotalPages(Math.max(1, res.totalPages));
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to load users', 'error');
    } finally {
      setLoading(false);
    }
  }, [canView, page, sort, search, roleFilter, deptFilter, activeFilter, showToast]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  useEffect(() => {
    if (canViewRoles) {
      apiFetch<PageResult<Role>>('/roles?active=true&size=100')
        .then((res) => setRoles(res.items))
        .catch(() => {});
    }
    if (canView) {
      apiFetch<PageResult<UserItem>>('/users?active=true&size=100')
        .then((res) => setManagerPool(res.items))
        .catch(() => {});
    }
    apiFetch<PageResult<Department>>('/departments?active=true&size=100')
      .then((res) => setDepartments(res.items))
      .catch(() => {});
    apiFetch<PageResult<ShiftItem>>('/shifts?active=true&size=100')
      .then((res) => setShifts(res.items))
      .catch(() => {});
  }, [canViewRoles, canView]);

  useEffect(() => {
    if (
      lastLiveEvent &&
      (lastLiveEvent.type === 'ready' || lastLiveEvent.resource === 'USER')
    ) {
      fetchUsers();
    }
  }, [lastLiveEvent, fetchUsers]);

  const openCreate = () => {
    setEditing(null);
    setFullName('');
    setUsername('');
    setEmail('');
    setPassword('');
    setRoleId(roles[0]?.id || '');
    setCreateDeptId('');
    setCreateManagerId('');
    setCreateShiftId('');
    setCreateJoiningDate('');
    setFormErrors({});
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (u: UserItem) => {
    setEditing(u);
    setFullName(u.fullName);
    setUsername(u.username);
    setEmail(u.email);
    setFormErrors({});
    setFormError('');
    setModalOpen(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFormErrors({});

    if (!editing && !PASSWORD_REGEX.test(password)) {
      setFormErrors({
        password: 'Password must be 8–72 characters with at least one letter and one number.',
      });
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await apiFetch(`/users/${editing.id}`, {
          method: 'PUT',
          body: { fullName: fullName.trim(), username: username.trim(), email: email.trim() },
        });
        showToast('User updated');
      } else {
        await apiFetch('/users', {
          method: 'POST',
          body: {
            fullName: fullName.trim(),
            username: username.trim(),
            email: email.trim(),
            password,
            roleId: Number(roleId),
            ...(createDeptId ? { departmentId: Number(createDeptId) } : {}),
            ...(createManagerId ? { managerId: Number(createManagerId) } : {}),
            ...(createShiftId ? { shiftId: Number(createShiftId) } : {}),
            ...(createJoiningDate ? { joiningDate: createJoiningDate } : {}),
          },
        });
        showToast('User created');
      }
      setModalOpen(false);
      fetchUsers();
    } catch (err: unknown) {
      if (err instanceof ApiError && err.errors) setFormErrors(err.errors);
      setFormError(err instanceof Error ? err.message : 'Failed to save user');
    } finally {
      setSaving(false);
    }
  };

  const openEmployment = (u: UserItem) => {
    setEmpTarget(u);
    setEmpDeptId(u.department?.id || '');
    setEmpManagerId(u.manager?.id || '');
    setEmpShiftId(u.shift?.id || '');
    setEmpJoiningDate(u.joiningDate || '');
  };

  const handleSaveEmployment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!empTarget) return;
    setSavingEmp(true);
    try {
      await apiFetch(`/users/${empTarget.id}/employment`, {
        method: 'PUT',
        body: {
          ...(empDeptId ? { departmentId: Number(empDeptId) } : {}),
          ...(empManagerId ? { managerId: Number(empManagerId) } : {}),
          ...(empShiftId ? { shiftId: Number(empShiftId) } : {}),
          ...(empJoiningDate ? { joiningDate: empJoiningDate } : {}),
        },
      });
      showToast('Employment details updated');
      setEmpTarget(null);
      fetchUsers();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to update employment', 'error');
    } finally {
      setSavingEmp(false);
    }
  };

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roleTarget || !newRoleId) return;
    setSavingRole(true);
    try {
      await apiFetch(`/users/${roleTarget.id}/role`, {
        method: 'PATCH',
        body: { roleId: Number(newRoleId) },
      });
      showToast('User role changed');
      setRoleTarget(null);
      fetchUsers();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to change role', 'error');
    } finally {
      setSavingRole(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pwTarget) return;
    setResetPwErr('');
    if (!PASSWORD_REGEX.test(resetPw)) {
      setResetPwErr('Password must be 8–72 characters with at least one letter and one number.');
      return;
    }
    setSavingPw(true);
    try {
      await apiFetch(`/users/${pwTarget.id}/password`, {
        method: 'PATCH',
        body: { newPassword: resetPw },
      });
      showToast('Password reset successfully');
      setPwTarget(null);
      setResetPw('');
    } catch (err: unknown) {
      if (err instanceof ApiError && err.errors?.newPassword) {
        setResetPwErr(err.errors.newPassword);
      } else {
        showToast(err instanceof Error ? err.message : 'Failed to reset password', 'error');
      }
    } finally {
      setSavingPw(false);
    }
  };

  const openStatusFlow = async (u: UserItem) => {
    setStatusTarget(u);
    setHandoverData(null);
    setTasksTo('');
    setProjectsTo('');
    setTeamTo('');
    setIgnoreOpenWork(false);
    if (u.active) {
      setLoadingHandover(true);
      try {
        const res = await apiFetch<UserHandoverSummary>(`/users/${u.id}/handover`);
        setHandoverData(res);
      } catch {
        // If /handover is not available on this backend build, allow normal deactivation
        setHandoverData(null);
      } finally {
        setLoadingHandover(false);
      }
    }
  };

  const handleToggleStatus = async () => {
    if (!statusTarget) return;
    setToggling(true);
    try {
      if (statusTarget.active && handoverData && !handoverData.nothingLeft && !ignoreOpenWork) {
        const body: Record<string, number> = {};
        if (tasksTo) body.tasksTo = Number(tasksTo);
        if (projectsTo) body.projectsTo = Number(projectsTo);
        if (teamTo) body.teamTo = Number(teamTo);
        if (Object.keys(body).length > 0) {
          await apiFetch(`/users/${statusTarget.id}/handover`, {
            method: 'POST',
            body,
          });
        }
      }
      await apiFetch(`/users/${statusTarget.id}/status`, {
        method: 'PATCH',
        body: {
          active: !statusTarget.active,
          ...(statusTarget.active && ignoreOpenWork ? { ignoreOpenWork: true } : {}),
        },
      });
      showToast(`${statusTarget.fullName} ${statusTarget.active ? 'deactivated' : 'activated'}`);
      setStatusTarget(null);
      fetchUsers();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to update status', 'error');
    } finally {
      setToggling(false);
    }
  };

  const openCustomAccess = async (u: UserItem) => {
    setAccessTarget(u);
    setLoadingAccess(true);
    try {
      const [grouped, userAccess] = await Promise.all([
        Object.keys(allGroupedPerms).length > 0
          ? Promise.resolve(allGroupedPerms)
          : apiFetch<Record<string, Permission[]>>('/permissions'),
        apiFetch<{ given?: Array<number | { id: number }>; taken?: Array<number | { id: number }> }>(
          `/users/${u.id}/permissions`
        ),
      ]);
      setAllGroupedPerms(grouped);
      const toIds = (arr?: Array<number | { id: number }>) =>
        (arr || []).map((x) => (typeof x === 'number' ? x : x.id));
      setGivenIds(toIds(userAccess.given));
      setTakenIds(toIds(userAccess.taken));
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to load user permissions', 'error');
      setAccessTarget(null);
    } finally {
      setLoadingAccess(false);
    }
  };

  const handleSaveCustomAccess = async () => {
    if (!accessTarget) return;
    setSavingAccess(true);
    try {
      await apiFetch(`/users/${accessTarget.id}/permissions`, {
        method: 'PUT',
        body: { given: givenIds, taken: takenIds },
      });
      showToast(`Updated custom access for ${accessTarget.fullName}`);
      setAccessTarget(null);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to update custom access', 'error');
    } finally {
      setSavingAccess(false);
    }
  };

  const selectedCreateRole = roles.find((r) => r.id === Number(roleId));

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">User Management</h1>
          <p className="text-sm text-slate-500">
            Users strictly below Level {currentUser?.level} ({totalItems} total).
          </p>
        </div>
        {canCreate && (
          <Button onClick={openCreate} className="bg-blue-600 hover:bg-blue-700">
            <Plus className="w-4 h-4" /> Add User
          </Button>
        )}
      </div>

      {!canView ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
          You have <code className="font-mono">USER_CREATE</code> permission, but do not hold{' '}
          <code className="font-mono">USER_VIEW</code> to list users.
        </div>
      ) : (
        <>
          {/* Filters */}
          <div className="flex flex-col sm:flex-row flex-wrap gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(0);
                }}
                placeholder="Search full name, username, or email..."
                className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
            {roles.length > 0 && (
              <select
                value={roleFilter}
                onChange={(e) => {
                  setRoleFilter(e.target.value);
                  setPage(0);
                }}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white"
              >
                <option value="">All Roles</option>
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} (L{r.level})
                  </option>
                ))}
              </select>
            )}
            {departments.length > 0 && (
              <select
                value={deptFilter}
                onChange={(e) => {
                  setDeptFilter(e.target.value);
                  setPage(0);
                }}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white"
              >
                <option value="">All Departments</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            )}
            <select
              value={activeFilter}
              onChange={(e) => {
                setActiveFilter(e.target.value);
                setPage(0);
              }}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white"
            >
              <option value="all">All Statuses</option>
              <option value="true">Active Only</option>
              <option value="false">Inactive Only</option>
            </select>
            <select
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                setPage(0);
              }}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white"
            >
              <option value="fullName,asc">Name (A-Z)</option>
              <option value="createdAt,desc">Newest First</option>
              <option value="role,asc">Role Level</option>
            </select>
          </div>

          {loading ? (
            <PageLoader label="Loading users..." />
          ) : users.length === 0 ? (
            <EmptyState
              icon={<UsersIcon className="w-6 h-6" />}
              title="No users found"
              description="Try adjusting your search or filter criteria."
            />
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-4 py-3">User</th>
                      <th className="px-4 py-3">Role</th>
                      <th className="px-4 py-3">Department / Manager / Shift</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {users.map((u) => (
                      <tr key={u.id} className="hover:bg-slate-50/60">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <Avatar name={u.fullName} color="#2563EB" size="sm" />
                            <div>
                              <div className="font-medium text-slate-900">{u.fullName}</div>
                              <div className="text-xs text-slate-500">
                                @{u.username} · {u.email}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant="indigo">
                            {u.role.name} · L{u.role.level}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          <div>{u.department?.name || 'No department'}</div>
                          <div className="text-slate-400">
                            {u.manager ? `Mgr: ${u.manager.fullName}` : 'No manager'}
                            {u.shift ? ` · ${u.shift.name}` : ''}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={u.active ? 'emerald' : 'neutral'}>
                            {u.active ? 'Active' : 'Inactive'}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            {canUpdate && (
                              <>
                                <Button variant="ghost" size="sm" onClick={() => openEdit(u)} title="Edit user">
                                  <Pencil className="w-3.5 h-3.5" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => openEmployment(u)}
                                  title="Set department, manager, shift & joining date"
                                >
                                  <Building2 className="w-3.5 h-3.5" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    setRoleTarget(u);
                                    setNewRoleId(u.role.id);
                                  }}
                                  title="Change role"
                                >
                                  <Shield className="w-3.5 h-3.5" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    setPwTarget(u);
                                    setResetPw('');
                                    setResetPwErr('');
                                  }}
                                  title="Reset password"
                                >
                                  <KeyRound className="w-3.5 h-3.5" />
                                </Button>
                              </>
                            )}
                            {canAccessManage && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => openCustomAccess(u)}
                                title="Custom access overrides"
                              >
                                <Sliders className="w-3.5 h-3.5" />
                              </Button>
                            )}
                            {canStatus && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => openStatusFlow(u)}
                                className={u.active ? 'text-rose-600' : 'text-emerald-600'}
                                title={u.active ? 'Deactivate' : 'Activate'}
                              >
                                {u.active ? <UserX className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
                              </Button>
                            )}
                          </div>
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
        </>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit User: ${editing.fullName}` : 'Add User'}
        maxWidth="lg"
      >
        <form onSubmit={handleSaveUser} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {formError}
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              required
            />
            {formErrors.fullName && <p className="mt-1 text-[11px] text-rose-600">{formErrors.fullName}</p>}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Username</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                required
              />
              {formErrors.username && <p className="mt-1 text-[11px] text-rose-600">{formErrors.username}</p>}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                required
              />
              {formErrors.email && <p className="mt-1 text-[11px] text-rose-600">{formErrors.email}</p>}
            </div>
          </div>

          {!editing && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Password</label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="8–72 chars, letter + number"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    required
                  />
                  {formErrors.password && <p className="mt-1 text-[11px] text-rose-600">{formErrors.password}</p>}
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Role</label>
                  <select
                    value={roleId}
                    onChange={(e) => setRoleId(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                    required
                  >
                    {roles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} (L{r.level})
                      </option>
                    ))}
                  </select>
                  {formErrors.roleId && <p className="mt-1 text-[11px] text-rose-600">{formErrors.roleId}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Department</label>
                  <select
                    value={createDeptId}
                    onChange={(e) => setCreateDeptId(e.target.value ? Number(e.target.value) : '')}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="">None</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Reporting Manager</label>
                  <select
                    value={createManagerId}
                    onChange={(e) => setCreateManagerId(e.target.value ? Number(e.target.value) : '')}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="">None</option>
                    {currentUser && selectedCreateRole && currentUser.level < selectedCreateRole.level && (
                      <option value={currentUser.id}>{currentUser.fullName} (You)</option>
                    )}
                    {managerPool
                      .filter((u) => selectedCreateRole && u.role.level < selectedCreateRole.level)
                      .map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.fullName} ({u.role.name})
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Shift</label>
                  <select
                    value={createShiftId}
                    onChange={(e) => setCreateShiftId(e.target.value ? Number(e.target.value) : '')}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="">Default</option>
                    {shifts.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.startTime}–{s.endTime})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Joining Date</label>
                  <input
                    type="date"
                    value={createJoiningDate}
                    onChange={(e) => setCreateJoiningDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                  {formErrors.joiningDate && (
                    <p className="mt-1 text-[11px] text-rose-600">{formErrors.joiningDate}</p>
                  )}
                </div>
              </div>
            </>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving} className="bg-blue-600 hover:bg-blue-700">
              {editing ? 'Save Changes' : 'Create User'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Employment Modal */}
      <Modal
        open={Boolean(empTarget)}
        onClose={() => setEmpTarget(null)}
        title={`Employment Details — ${empTarget?.fullName || ''}`}
      >
        <form onSubmit={handleSaveEmployment} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Department</label>
            <select
              value={empDeptId}
              onChange={(e) => setEmpDeptId(e.target.value ? Number(e.target.value) : '')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="">None</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Reporting Manager</label>
            <select
              value={empManagerId}
              onChange={(e) => setEmpManagerId(e.target.value ? Number(e.target.value) : '')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="">None</option>
              {currentUser && empTarget && currentUser.level < empTarget.role.level && (
                <option value={currentUser.id}>{currentUser.fullName} (You)</option>
              )}
              {managerPool
                .filter((u) => empTarget && u.role.level < empTarget.role.level)
                .map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.fullName} ({u.role.name})
                  </option>
                ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Shift</label>
            <select
              value={empShiftId}
              onChange={(e) => setEmpShiftId(e.target.value ? Number(e.target.value) : '')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="">Default</option>
              {shifts.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.startTime}–{s.endTime})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Joining Date</label>
            <input
              type="date"
              value={empJoiningDate}
              onChange={(e) => setEmpJoiningDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setEmpTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={savingEmp} className="bg-blue-600 hover:bg-blue-700">
              Save Employment
            </Button>
          </div>
        </form>
      </Modal>

      {/* Change Role Modal */}
      <Modal
        open={Boolean(roleTarget)}
        onClose={() => setRoleTarget(null)}
        title={`Change Role — ${roleTarget?.fullName || ''}`}
        maxWidth="sm"
      >
        <form onSubmit={handleSaveRole} className="space-y-4">
          <select
            value={newRoleId}
            onChange={(e) => setNewRoleId(Number(e.target.value))}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            required
          >
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} (Level {r.level})
              </option>
            ))}
          </select>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setRoleTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={savingRole} className="bg-blue-600 hover:bg-blue-700">
              Update Role
            </Button>
          </div>
        </form>
      </Modal>

      {/* Reset Password Modal */}
      <Modal
        open={Boolean(pwTarget)}
        onClose={() => setPwTarget(null)}
        title={`Reset Password — ${pwTarget?.fullName || ''}`}
        maxWidth="sm"
      >
        <form onSubmit={handleResetPassword} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">New Password</label>
            <input
              type="password"
              value={resetPw}
              onChange={(e) => setResetPw(e.target.value)}
              placeholder="8–72 chars, letter + number"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              required
            />
            {resetPwErr && <p className="mt-1 text-[11px] text-rose-600">{resetPwErr}</p>}
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setPwTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={savingPw} className="bg-blue-600 hover:bg-blue-700">
              Reset Password
            </Button>
          </div>
        </form>
      </Modal>

      {/* Custom Access Overrides Modal */}
      <Modal
        open={Boolean(accessTarget)}
        onClose={() => setAccessTarget(null)}
        title={`Custom Access Overrides — ${accessTarget?.fullName || ''}`}
        maxWidth="lg"
      >
        {loadingAccess ? (
          <p className="py-6 text-center text-xs text-slate-500">Loading permissions...</p>
        ) : (
          <div className="space-y-4">
            <p className="text-xs text-slate-500">
              Grant extra permissions (<strong>Give</strong>) or revoke role-inherited permissions (<strong>Take</strong>) for this user.
            </p>
            <div className="max-h-96 overflow-y-auto space-y-4 pr-1">
              {Object.entries(allGroupedPerms).map(([moduleName, perms]) => (
                <div key={moduleName} className="rounded-lg border border-slate-200 p-3">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                    {moduleName}
                  </p>
                  <div className="space-y-1.5">
                    {perms.map((p) => {
                      const isGiven = givenIds.includes(p.id);
                      const isTaken = takenIds.includes(p.id);
                      return (
                        <div key={p.id} className="flex items-center justify-between gap-2 text-xs py-1 border-b border-slate-100 last:border-0">
                          <div>
                            <span className="font-mono font-medium text-slate-800">{p.code}</span>
                            {p.description && (
                              <span className="block text-[11px] text-slate-500">{p.description}</span>
                            )}
                          </div>
                          <div className="flex items-center gap-3 shrink-0">
                            <div className="inline-flex items-center gap-1.5 text-emerald-700">
                              <ToggleSwitch
                                checked={isGiven}
                                accent="emerald"
                                size="sm"
                                label={`Give ${p.code}`}
                                onChange={() => {
                                  setGivenIds((prev) =>
                                    isGiven ? prev.filter((id) => id !== p.id) : [...prev, p.id]
                                  );
                                  if (!isGiven) setTakenIds((prev) => prev.filter((id) => id !== p.id));
                                }}
                              />
                              <span>Give</span>
                            </div>
                            <div className="inline-flex items-center gap-1.5 text-rose-700">
                              <ToggleSwitch
                                checked={isTaken}
                                accent="rose"
                                size="sm"
                                label={`Take ${p.code}`}
                                onChange={() => {
                                  setTakenIds((prev) =>
                                    isTaken ? prev.filter((id) => id !== p.id) : [...prev, p.id]
                                  );
                                  if (!isTaken) setGivenIds((prev) => prev.filter((id) => id !== p.id));
                                }}
                              />
                              <span>Take</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setAccessTarget(null)}>
                Cancel
              </Button>
              <Button onClick={handleSaveCustomAccess} loading={savingAccess} className="bg-blue-600 hover:bg-blue-700">
                Save Overrides
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Safe Deactivation with Handover Modal / Confirm */}
      {statusTarget?.active ? (
        <Modal
          open={Boolean(statusTarget)}
          onClose={() => setStatusTarget(null)}
          title={`Deactivate ${statusTarget.fullName}`}
          maxWidth="md"
        >
          <div className="space-y-4 text-sm">
            {loadingHandover ? (
              <p className="text-xs text-slate-500">Checking open tasks, owned projects, and direct reports...</p>
            ) : handoverData && !handoverData.nothingLeft ? (
              <div className="space-y-3">
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                  <strong>Work Handover Required:</strong> This user has{' '}
                  {handoverData.openTasks.length} open task(s),{' '}
                  {handoverData.ownedProjects.length} owned project(s), and{' '}
                  {handoverData.directReports.length} direct report(s).
                </div>

                {handoverData.openTasks.length > 0 && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Transfer Open Tasks To
                    </label>
                    <select
                      value={tasksTo}
                      onChange={(e) => setTasksTo(e.target.value ? Number(e.target.value) : '')}
                      disabled={ignoreOpenWork}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                    >
                      <option value="">Select replacement...</option>
                      {managerPool
                        .filter((m) => m.id !== statusTarget.id)
                        .map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.fullName}
                          </option>
                        ))}
                    </select>
                  </div>
                )}

                {handoverData.ownedProjects.length > 0 && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Transfer Owned Projects To
                    </label>
                    <select
                      value={projectsTo}
                      onChange={(e) => setProjectsTo(e.target.value ? Number(e.target.value) : '')}
                      disabled={ignoreOpenWork}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                    >
                      <option value="">Select replacement...</option>
                      {managerPool
                        .filter((m) => m.id !== statusTarget.id)
                        .map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.fullName}
                          </option>
                        ))}
                    </select>
                  </div>
                )}

                {handoverData.directReports.length > 0 && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Reassign Direct Reports To
                    </label>
                    <select
                      value={teamTo}
                      onChange={(e) => setTeamTo(e.target.value ? Number(e.target.value) : '')}
                      disabled={ignoreOpenWork}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                    >
                      <option value="">Select replacement...</option>
                      {managerPool
                        .filter((m) => m.id !== statusTarget.id)
                        .map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.fullName}
                          </option>
                        ))}
                    </select>
                  </div>
                )}

                <div className="flex items-center gap-2.5 text-xs text-rose-700 pt-1">
                  <ToggleSwitch
                    checked={ignoreOpenWork}
                    onChange={setIgnoreOpenWork}
                    accent="rose"
                    size="sm"
                    label="Urgent ignore open work"
                  />
                  <span>Urgent: Deactivate immediately without transferring open work (ignoreOpenWork)</span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-600">
                Deactivating {statusTarget.fullName} will immediately revoke their access. No open handover items remain.
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setStatusTarget(null)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                loading={toggling}
                disabled={loadingHandover}
                onClick={handleToggleStatus}
              >
                Confirm Deactivate
              </Button>
            </div>
          </div>
        </Modal>
      ) : (
        <ConfirmDialog
          open={Boolean(statusTarget)}
          onClose={() => setStatusTarget(null)}
          onConfirm={handleToggleStatus}
          loading={toggling}
          variant="primary"
          confirmLabel="Activate"
          title="Activate User"
          description={`Restore access for ${statusTarget?.fullName}?`}
        />
      )}
    </div>
  );
};
