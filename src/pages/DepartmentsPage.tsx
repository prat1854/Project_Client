import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Building2, Pencil, Power } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { Department, PageResult } from '../types';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { EmptyState, PageLoader } from '../components/ui/Spinner';

export const DepartmentsPage: React.FC = () => {
  const { lastLiveEvent } = useAuth();
  const { showToast } = useToast();

  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Department | null>(null);
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<PageResult<Department>>('/departments?page=0&size=100');
      setDepartments(res.items);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to load departments', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (lastLiveEvent && (lastLiveEvent.type === 'ready' || lastLiveEvent.resource === 'DEPARTMENT')) {
      load();
    }
  }, [lastLiveEvent, load]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await apiFetch(`/departments/${editing.id}`, {
          method: 'PUT',
          body: { name: name.trim() },
        });
        showToast('Department renamed');
      } else {
        await apiFetch('/departments', {
          method: 'POST',
          body: { name: name.trim() },
        });
        showToast('Department created');
      }
      setModalOpen(false);
      load();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to save department', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (d: Department) => {
    try {
      await apiFetch(`/departments/${d.id}/status`, {
        method: 'PATCH',
        body: { active: !d.active },
      });
      showToast(`Department ${d.active ? 'deactivated' : 'activated'}`);
      load();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to update status', 'error');
    }
  };

  if (loading) return <PageLoader label="Loading departments..." />;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Departments</h1>
          <p className="text-sm text-slate-500">Create, rename, and manage organizational departments.</p>
        </div>
        <Button
          onClick={() => {
            setEditing(null);
            setName('');
            setModalOpen(true);
          }}
          className="bg-blue-600 hover:bg-blue-700"
        >
          <Plus className="w-4 h-4" /> Add Department
        </Button>
      </div>

      {departments.length === 0 ? (
        <EmptyState
          icon={<Building2 className="w-6 h-6" />}
          title="No departments yet"
          description="Create your first department to assign users and leave limits."
        />
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-100 shadow-2xs">
          {departments.map((d) => (
            <div key={d.id} className="px-5 py-3.5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="font-semibold text-sm text-slate-900">{d.name}</span>
                <Badge variant={d.active ? 'emerald' : 'rose'}>
                  {d.active ? 'Active' : 'Inactive'}
                </Badge>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setEditing(d);
                    setName(d.name);
                    setModalOpen(true);
                  }}
                >
                  <Pencil className="w-3.5 h-3.5" /> Rename
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => handleToggle(d)}
                  className={d.active ? 'text-rose-600' : 'text-emerald-600'}
                >
                  <Power className="w-3.5 h-3.5" /> {d.active ? 'Deactivate' : 'Activate'}
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Rename Department' : 'Create Department'}
        maxWidth="sm"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Department Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving} className="bg-blue-600 hover:bg-blue-700">
              Save
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
