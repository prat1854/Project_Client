import React, { useCallback, useEffect, useState } from 'react';
import { Clock, Plus, Pencil, Star, Power } from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api';
import type { PageResult, ShiftItem } from '../types';
import { useToast } from '../context/ToastContext';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { EmptyState, PageLoader } from '../components/ui/Spinner';

export const ShiftsPage: React.FC = () => {
  const { showToast } = useToast();

  const [shifts, setShifts] = useState<ShiftItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ShiftItem | null>(null);
  const [name, setName] = useState('');
  const [startTime, setStartTime] = useState('09:30');
  const [endTime, setEndTime] = useState('18:30');
  const [graceMinutes, setGraceMinutes] = useState(15);
  const [breakMinutes, setBreakMinutes] = useState(60);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const loadShifts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ size: '100', sort: 'name,asc' });
      if (search.trim()) params.set('search', search.trim());
      const res = await apiFetch<PageResult<ShiftItem>>(`/shifts?${params.toString()}`);
      setShifts(res.items);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to load shifts', 'error');
    } finally {
      setLoading(false);
    }
  }, [search, showToast]);

  useEffect(() => {
    loadShifts();
  }, [loadShifts]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setStartTime('09:30');
    setEndTime('18:30');
    setGraceMinutes(15);
    setBreakMinutes(60);
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (s: ShiftItem) => {
    setEditing(s);
    setName(s.name);
    setStartTime(s.startTime.slice(0, 5));
    setEndTime(s.endTime.slice(0, 5));
    setGraceMinutes(s.graceMinutes ?? 15);
    setBreakMinutes(s.breakMinutes ?? 60);
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      const body = {
        name: name.trim(),
        startTime,
        endTime,
        graceMinutes: Number(graceMinutes),
        breakMinutes: Number(breakMinutes),
      };
      if (editing) {
        await apiFetch(`/shifts/${editing.id}`, { method: 'PUT', body });
        showToast('Shift updated');
      } else {
        await apiFetch('/shifts', { method: 'POST', body });
        showToast('Shift created');
      }
      setModalOpen(false);
      loadShifts();
    } catch (err: unknown) {
      if (err instanceof ApiError && err.errors) {
        setFormError(Object.values(err.errors).join(' '));
      } else {
        setFormError(err instanceof Error ? err.message : 'Failed to save shift');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (s: ShiftItem) => {
    try {
      await apiFetch(`/shifts/${s.id}/status`, {
        method: 'PATCH',
        body: { active: !s.active },
      });
      showToast(s.active ? 'Shift deactivated' : 'Shift activated');
      loadShifts();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to update shift status', 'error');
    }
  };

  const handleMakeDefault = async (s: ShiftItem) => {
    try {
      await apiFetch(`/shifts/${s.id}/default`, { method: 'PATCH' });
      showToast(`"${s.name}" is now the default shift`);
      loadShifts();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to set default shift', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Shifts Management</h1>
          <p className="text-sm text-slate-500">
            Configure working hours, grace periods, and the organization default shift.
          </p>
        </div>
        <Button onClick={openCreate} className="bg-blue-600 hover:bg-blue-700">
          <Plus className="w-4 h-4" /> New Shift
        </Button>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search shifts by name..."
          className="w-full max-w-sm rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
        />
      </div>

      {loading ? (
        <PageLoader label="Loading shifts..." />
      ) : shifts.length === 0 ? (
        <EmptyState
          icon={<Clock className="w-6 h-6" />}
          title="No shifts configured"
          description="Create your first shift schedule to assign working hours to employees."
        />
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Shift Name</th>
                  <th className="px-4 py-3">Timing</th>
                  <th className="px-4 py-3">Grace Period</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {shifts.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900">{s.name}</span>
                        {s.defaultShift && (
                          <Badge variant="indigo">
                            <Star className="w-3 h-3 mr-1 inline" /> Default
                          </Badge>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">
                      {s.startTime.slice(0, 5)} – {s.endTime.slice(0, 5)}
                      {s.endsNextDay && (
                        <span className="ml-1.5 text-[11px] text-amber-600 font-medium">(+1 day)</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {s.graceMinutes ?? 0} min
                      {typeof s.breakMinutes === 'number' && ` · ${s.breakMinutes} min break`}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={s.active ? 'emerald' : 'neutral'}>
                        {s.active ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button variant="ghost" size="sm" onClick={() => openEdit(s)}>
                          <Pencil className="w-3.5 h-3.5" /> Edit
                        </Button>
                        {!s.defaultShift && s.active && (
                          <Button variant="ghost" size="sm" onClick={() => handleMakeDefault(s)}>
                            <Star className="w-3.5 h-3.5" /> Set Default
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleToggleStatus(s)}
                          disabled={Boolean(s.defaultShift && s.active)}
                          title={s.defaultShift ? 'Cannot deactivate the default shift' : undefined}
                        >
                          <Power className="w-3.5 h-3.5" /> {s.active ? 'Deactivate' : 'Activate'}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Shift' : 'Create Shift'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {formError}
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Shift Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={50}
              required
              placeholder="e.g., General Shift"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Start Time</label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">End Time</label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Grace Minutes (0–240)
              </label>
              <input
                type="number"
                min={0}
                max={240}
                value={graceMinutes}
                onChange={(e) => setGraceMinutes(Number(e.target.value))}
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Break Minutes
              </label>
              <input
                type="number"
                min={0}
                max={240}
                value={breakMinutes}
                onChange={(e) => setBreakMinutes(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving} className="bg-blue-600 hover:bg-blue-700">
              {editing ? 'Save Changes' : 'Create Shift'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
