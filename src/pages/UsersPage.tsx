import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, UserCheck, UserX, Pencil, Users as UsersIcon, Clock } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { RoleSummary, User } from '../types';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Button } from '../components/ui/Button';
import { Avatar } from '../components/ui/Avatar';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState, PageLoader } from '../components/ui/Spinner';

export const UsersPage: React.FC = () => {
  const { user: currentUser, hasPermission } = useAuth();
  const { showToast } = useToast();

  const [users, setUsers] = useState<User[]>([]);
  const [assignableRoles, setAssignableRoles] = useState<RoleSummary[]>([]);
  const [allRoles, setAllRoles] = useState<RoleSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formJobTitle, setFormJobTitle] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [formRoleId, setFormRoleId] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  // Confirm status toggle
  const [statusTarget, setStatusTarget] = useState<User | null>(null);
  const [toggling, setToggling] = useState(false);

  const canCreate = hasPermission('users', 'create');
  const canEdit = hasPermission('users', 'edit');
  const canAssign = hasPermission('users', 'assign');

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: '10',
        status: statusFilter,
      });
      if (search.trim()) params.set('search', search.trim());
      if (roleFilter) params.set('roleId', roleFilter);

      const res = await apiFetch<{
        users: User[];
        pagination: { total: number; totalPages: number };
      }>(`/users?${params.toString()}`);

      setUsers(res.users);
      setTotal(res.pagination.total);
      setTotalPages(res.pagination.totalPages);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to load users', 'error');
    } finally {
      setLoading(false);
    }
  }, [page, search, roleFilter, statusFilter, showToast]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  useEffect(() => {
    apiFetch<{ roles: RoleSummary[] }>('/roles/assignable')
      .then((res) => setAssignableRoles(res.roles))
      .catch(() => {});
    if (hasPermission('roles', 'view')) {
      apiFetch<{ roles: RoleSummary[] }>('/roles')
        .then((res) => setAllRoles(res.roles))
        .catch(() => {});
    }
  }, [hasPermission]);

  const canManageTarget = (target: User) => {
    if (!currentUser) return false;
    return target.id !== currentUser.id && target.role.level > currentUser.role.level;
  };

  const openCreateModal = () => {
    setEditingUser(null);
    setFormName('');
    setFormEmail('');
    setFormJobTitle('');
    setFormPassword('');
    setFormRoleId(assignableRoles[0]?.id || '');
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (u: User) => {
    setEditingUser(u);
    setFormName(u.name);
    setFormEmail(u.email);
    setFormJobTitle(u.jobTitle || '');
    setFormPassword('');
    setFormRoleId(u.roleId);
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (formName.trim().length < 2) {
      setFormError('Name must be at least 2 characters.');
      return;
    }
    if (!editingUser && formPassword.length < 6) {
      setFormError('Password must be at least 6 characters.');
      return;
    }
    if (!formRoleId) {
      setFormError('Please select a role.');
      return;
    }

    setSaving(true);
    try {
      if (editingUser) {
        await apiFetch(`/users/${editingUser.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            name: formName.trim(),
            email: formEmail.trim(),
            jobTitle: formJobTitle.trim(),
            ...(canAssign ? { roleId: formRoleId } : {}),
            ...(formPassword ? { password: formPassword } : {}),
          }),
        });
        showToast('User updated successfully');
      } else {
        await apiFetch('/users', {
          method: 'POST',
          body: JSON.stringify({
            name: formName.trim(),
            email: formEmail.trim(),
            jobTitle: formJobTitle.trim(),
            password: formPassword,
            roleId: formRoleId,
          }),
        });
        showToast('User created successfully');
      }
      setModalOpen(false);
      fetchUsers();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Failed to save user');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async () => {
    if (!statusTarget) return;
    setToggling(true);
    try {
      await apiFetch(`/users/${statusTarget.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !statusTarget.isActive }),
      });
      showToast(
        `${statusTarget.name} has been ${statusTarget.isActive ? 'deactivated' : 'activated'}`
      );
      setStatusTarget(null);
      fetchUsers();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to update status', 'error');
    } finally {
      setToggling(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">User Management</h1>
          <p className="text-sm text-slate-500">
            Manage team members, role assignments, and account status ({total} total).
          </p>
        </div>
        {canCreate && assignableRoles.length > 0 && (
          <Button onClick={openCreateModal}>
            <Plus className="w-4 h-4" />
            Add User
          </Button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by name, email, or job title..."
            className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
        {allRoles.length > 0 && (
          <select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white focus:border-indigo-500 focus:outline-none"
          >
            <option value="">All Roles</option>
            {allRoles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} (L{r.level})
              </option>
            ))}
          </select>
        )}
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white focus:border-indigo-500 focus:outline-none"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active Only</option>
          <option value="inactive">Inactive Only</option>
        </select>
      </div>

      {/* Table */}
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
              <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Role & Authority</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => {
                  const manageable = canManageTarget(u);
                  return (
                    <tr key={u.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar name={u.name} color={u.avatarColor} size="sm" />
                          <div>
                            <div className="font-medium text-slate-900">
                              {u.name}
                              {u.id === currentUser?.id && (
                                <span className="ml-1.5 text-[11px] font-normal text-indigo-600">
                                  (You)
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-500">
                              {u.email}
                              {u.jobTitle ? ` · ${u.jobTitle}` : ''}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="indigo">
                          {u.role.name} · Level {u.role.level}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={u.isActive ? 'emerald' : 'neutral'}>
                          {u.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          {hasPermission('attendance', 'view') && (
                            <Link
                              to={`/employees/${u.id}/attendance`}
                              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50"
                              title="Time & Attendance Profile"
                            >
                              <Clock className="w-3.5 h-3.5" />
                              Attendance
                            </Link>
                          )}
                          {canEdit && manageable ? (
                            <>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => openEditModal(u)}
                                title="Edit user"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                Edit
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setStatusTarget(u)}
                                className={u.isActive ? 'text-rose-600 hover:text-rose-700' : 'text-emerald-600 hover:text-emerald-700'}
                              >
                                {u.isActive ? (
                                  <>
                                    <UserX className="w-3.5 h-3.5" /> Deactivate
                                  </>
                                ) : (
                                  <>
                                    <UserCheck className="w-3.5 h-3.5" /> Activate
                                  </>
                                )}
                              </Button>
                            </>
                          ) : (
                            <span className="text-xs text-slate-400 px-1">Protected</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
              <span>
                Page {page} of {totalPages}
              </span>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingUser ? `Edit User: ${editingUser.name}` : 'Create New User'}
        subtitle="Only roles strictly below your authority level can be assigned."
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
            <input
              type="text"
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
            <input
              type="email"
              value={formEmail}
              onChange={(e) => setFormEmail(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Job Title</label>
              <input
                type="text"
                value={formJobTitle}
                onChange={(e) => setFormJobTitle(e.target.value)}
                placeholder="e.g. Product Engineer"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Role</label>
              <select
                value={formRoleId}
                onChange={(e) => setFormRoleId(e.target.value)}
                disabled={Boolean(editingUser && !canAssign)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-indigo-500 focus:outline-none disabled:bg-slate-100"
                required
              >
                {assignableRoles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} (Level {r.level})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {editingUser ? 'New Password (leave blank to keep current)' : 'Initial Password'}
            </label>
            <input
              type="password"
              value={formPassword}
              onChange={(e) => setFormPassword(e.target.value)}
              placeholder={editingUser ? '••••••••' : 'At least 6 characters'}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              required={!editingUser}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editingUser ? 'Save Changes' : 'Create User'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Confirm Activate/Deactivate */}
      <ConfirmDialog
        open={Boolean(statusTarget)}
        onClose={() => setStatusTarget(null)}
        onConfirm={handleToggleStatus}
        loading={toggling}
        variant={statusTarget?.isActive ? 'danger' : 'primary'}
        confirmLabel={statusTarget?.isActive ? 'Deactivate' : 'Activate'}
        title={statusTarget?.isActive ? 'Deactivate User' : 'Activate User'}
        description={
          statusTarget?.isActive
            ? `Are you sure you want to deactivate ${statusTarget?.name}? They will no longer be able to sign in, while their historical records are preserved.`
            : `Restore workspace access for ${statusTarget?.name}?`
        }
      />
    </div>
  );
};
