import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2, Calendar, SlidersHorizontal, Save } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { Department, DepartmentLeaveLimit, Holiday, LeaveType, PageResult } from '../types';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { PageLoader } from '../components/ui/Spinner';
import { ToggleSwitch } from '../components/ui/ToggleSwitch';

export const LeaveSettingsPage: React.FC = () => {
  const { lastLiveEvent } = useAuth();
  const { showToast } = useToast();

  const [leaveTypes, setLeaveTypes] = useState<LeaveType[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [selectedDeptId, setSelectedDeptId] = useState<number | ''>('');
  const [limits, setLimits] = useState<DepartmentLeaveLimit[]>([]);
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingLimits, setSavingLimits] = useState(false);

  // Leave type modal
  const [typeModal, setTypeModal] = useState(false);
  const [editingType, setEditingType] = useState<LeaveType | null>(null);
  const [tName, setTName] = useState('');
  const [tPaid, setTPaid] = useState(true);
  const [tDays, setTDays] = useState('12');
  const [tBackdate, setTBackdate] = useState('0');
  const [tActive, setTActive] = useState(true);

  // Holiday modal
  const [holModal, setHolModal] = useState(false);
  const [hName, setHName] = useState('');
  const [hDate, setHDate] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [ltRes, deptRes, holRes] = await Promise.all([
        apiFetch<PageResult<LeaveType>>('/leave-types?page=0&size=100'),
        apiFetch<PageResult<Department>>('/departments?active=true&size=100'),
        apiFetch<PageResult<Holiday>>(`/holidays?year=${new Date().getFullYear()}&size=100`),
      ]);
      setLeaveTypes(ltRes.items);
      setDepartments(deptRes.items);
      setHolidays(holRes.items);
      if (deptRes.items[0] && !selectedDeptId) {
        setSelectedDeptId(deptRes.items[0].id);
      }
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to load leave settings', 'error');
    } finally {
      setLoading(false);
    }
  }, [selectedDeptId, showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!selectedDeptId) return;
    apiFetch<DepartmentLeaveLimit[]>(`/departments/${selectedDeptId}/leave-limits`)
      .then(setLimits)
      .catch(() => {});
  }, [selectedDeptId]);

  useEffect(() => {
    if (
      lastLiveEvent &&
      (lastLiveEvent.type === 'ready' ||
        lastLiveEvent.resource === 'LEAVE_TYPE' ||
        lastLiveEvent.resource === 'LEAVE_LIMIT' ||
        lastLiveEvent.resource === 'HOLIDAY')
    ) {
      loadAll();
    }
  }, [lastLiveEvent, loadAll]);

  const handleSaveType = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        name: tName.trim(),
        paid: tPaid,
        daysPerYear: tDays === '' ? null : Number(tDays),
        backdateDays: Number(tBackdate) || 0,
        active: tActive,
      };
      if (editingType) {
        await apiFetch(`/leave-types/${editingType.id}`, { method: 'PUT', body: payload });
        showToast('Leave type updated');
      } else {
        await apiFetch('/leave-types', { method: 'POST', body: payload });
        showToast('Leave type created');
      }
      setTypeModal(false);
      loadAll();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to save leave type', 'error');
    }
  };

  const handleSaveLimits = async () => {
    if (!selectedDeptId) return;
    setSavingLimits(true);
    try {
      const updated = await apiFetch<DepartmentLeaveLimit[]>(
        `/departments/${selectedDeptId}/leave-limits`,
        {
          method: 'PUT',
          body: {
            limits: limits.map((l) => ({
              leaveTypeId: l.leaveType.id,
              allowed: l.allowed,
              daysPerYear: l.allowed ? l.daysPerYear : null,
            })),
          },
        }
      );
      setLimits(updated);
      showToast('Department leave limits saved');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to save limits', 'error');
    } finally {
      setSavingLimits(false);
    }
  };

  const handleAddHoliday = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/holidays', { method: 'POST', body: { date: hDate, name: hName.trim() } });
      showToast('Holiday added');
      setHolModal(false);
      setHName('');
      setHDate('');
      loadAll();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to add holiday', 'error');
    }
  };

  const handleDeleteHoliday = async (id: number) => {
    try {
      await apiFetch(`/holidays/${id}`, { method: 'DELETE' });
      showToast('Holiday deleted');
      loadAll();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to delete holiday', 'error');
    }
  };

  if (loading) return <PageLoader label="Loading leave settings..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Leave Settings &amp; Holidays
          </h1>
          <p className="text-sm text-slate-500">
            Configure leave types, department leave limits, and company holidays.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setHolModal(true)}>
            <Calendar className="w-4 h-4" /> Add Holiday
          </Button>
          <Button
            onClick={() => {
              setEditingType(null);
              setTName('');
              setTPaid(true);
              setTDays('12');
              setTBackdate('0');
              setTActive(true);
              setTypeModal(true);
            }}
            className="bg-blue-600 hover:bg-blue-700"
          >
            <Plus className="w-4 h-4" /> Add Leave Type
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Leave Types */}
        <div className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-3.5 flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-blue-600" />
            <h2 className="text-sm font-semibold text-slate-900">Leave Types</h2>
          </div>
          <div className="divide-y divide-slate-100">
            {leaveTypes.map((lt) => (
              <div key={lt.id} className="px-5 py-3 flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm text-slate-900">{lt.name}</span>
                    <Badge variant={lt.paid ? 'indigo' : 'neutral'}>
                      {lt.paid ? 'Paid' : 'Unpaid'}
                    </Badge>
                    {!lt.active && <Badge variant="rose">Inactive</Badge>}
                  </div>
                  <p className="text-xs text-slate-500">
                    {lt.daysPerYear === null ? 'Unlimited' : `${lt.daysPerYear} days/yr`} · Backdate:{' '}
                    {lt.backdateDays}d
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setEditingType(lt);
                    setTName(lt.name);
                    setTPaid(lt.paid);
                    setTDays(lt.daysPerYear === null ? '' : String(lt.daysPerYear));
                    setTBackdate(String(lt.backdateDays));
                    setTActive(lt.active);
                    setTypeModal(true);
                  }}
                >
                  Edit
                </Button>
              </div>
            ))}
          </div>
        </div>

        {/* Holidays */}
        <div className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-3.5 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-blue-600" />
            <h2 className="text-sm font-semibold text-slate-900">Holidays ({holidays.length})</h2>
          </div>
          <div className="divide-y divide-slate-100">
            {holidays.map((h) => (
              <div key={h.id} className="px-5 py-3 flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-slate-900">{h.name}</p>
                  <p className="text-xs font-mono text-slate-500">{h.date}</p>
                </div>
                <button
                  onClick={() => handleDeleteHoliday(h.id)}
                  className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Department Leave Limits */}
      {departments.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <h2 className="text-sm font-semibold text-slate-900">Department Leave Limits</h2>
              <select
                value={selectedDeptId}
                onChange={(e) => setSelectedDeptId(Number(e.target.value))}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white"
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <Button
              size="sm"
              loading={savingLimits}
              onClick={handleSaveLimits}
              className="bg-blue-600 hover:bg-blue-700"
            >
              <Save className="w-3.5 h-3.5" /> Save Limits
            </Button>
          </div>
          <div className="divide-y divide-slate-100">
            {limits.map((lim, idx) => (
              <div key={lim.leaveType.id} className="py-2.5 flex items-center justify-between gap-4">
                <div>
                  <span className="text-sm font-medium text-slate-800">{lim.leaveType.name}</span>
                  {lim.isDefault && <span className="ml-2 text-xs text-slate-400">(Default)</span>}
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2 text-xs text-slate-600">
                    <ToggleSwitch
                      checked={lim.allowed}
                      size="sm"
                      label={`Allow ${lim.leaveType.name}`}
                      onChange={(val) =>
                        setLimits((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, allowed: val } : x))
                        )
                      }
                    />
                    <span>Allowed</span>
                  </div>
                  <input
                    type="number"
                    step="0.5"
                    disabled={!lim.allowed}
                    value={lim.daysPerYear ?? ''}
                    placeholder="Unlimited"
                    onChange={(e) =>
                      setLimits((prev) =>
                        prev.map((x, i) =>
                          i === idx
                            ? {
                                ...x,
                                daysPerYear: e.target.value === '' ? null : Number(e.target.value),
                              }
                            : x
                        )
                      )
                    }
                    className="w-28 rounded-lg border border-slate-300 px-2.5 py-1 text-xs disabled:bg-slate-100"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Leave Type Modal */}
      <Modal
        open={typeModal}
        onClose={() => setTypeModal(false)}
        title={editingType ? 'Edit Leave Type' : 'Create Leave Type'}
        maxWidth="sm"
      >
        <form onSubmit={handleSaveType} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Name</label>
            <input
              type="text"
              value={tName}
              onChange={(e) => setTName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Days/Year (blank = unlimited)
              </label>
              <input
                type="number"
                step="0.5"
                value={tDays}
                onChange={(e) => setTDays(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Backdate Days</label>
              <input
                type="number"
                min={0}
                value={tBackdate}
                onChange={(e) => setTBackdate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex gap-5 text-xs">
            <div className="flex items-center gap-2">
              <ToggleSwitch checked={tPaid} onChange={setTPaid} size="sm" label="Paid Leave" />
              <span>Paid Leave</span>
            </div>
            <div className="flex items-center gap-2">
              <ToggleSwitch checked={tActive} onChange={setTActive} size="sm" label="Active" />
              <span>Active</span>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setTypeModal(false)}>
              Cancel
            </Button>
            <Button type="submit" className="bg-blue-600 hover:bg-blue-700">
              Save
            </Button>
          </div>
        </form>
      </Modal>

      {/* Holiday Modal */}
      <Modal open={holModal} onClose={() => setHolModal(false)} title="Add Holiday" maxWidth="sm">
        <form onSubmit={handleAddHoliday} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Holiday Name</label>
            <input
              type="text"
              value={hName}
              onChange={(e) => setHName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Date</label>
            <input
              type="date"
              value={hDate}
              onChange={(e) => setHDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setHolModal(false)}>
              Cancel
            </Button>
            <Button type="submit" className="bg-blue-600 hover:bg-blue-700">
              Add Holiday
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
