import React, { useCallback, useEffect, useState } from 'react';
import { Plus, CalendarClock, Trash2, UserPlus, Calendar } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { Holiday, ProjectMemberUser, Shift } from '../types';
import { useToast } from '../context/ToastContext';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { PageLoader } from '../components/ui/Spinner';

const WEEKDAYS = [
  { id: '0', label: 'Sun' },
  { id: '1', label: 'Mon' },
  { id: '2', label: 'Tue' },
  { id: '3', label: 'Wed' },
  { id: '4', label: 'Thu' },
  { id: '5', label: 'Fri' },
  { id: '6', label: 'Sat' },
];

export const ShiftsHolidaysPage: React.FC = () => {
  const { showToast } = useToast();

  const [shifts, setShifts] = useState<Shift[]>([]);
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [users, setUsers] = useState<ProjectMemberUser[]>([]);
  const [loading, setLoading] = useState(true);

  // Create Shift Modal
  const [shiftModal, setShiftModal] = useState(false);
  const [shiftName, setShiftName] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('18:00');
  const [graceMinutes, setGraceMinutes] = useState(15);
  const [weeklyOffs, setWeeklyOffs] = useState<string[]>(['0', '6']);
  const [savingShift, setSavingShift] = useState(false);

  // Assign Shift Modal
  const [assignModal, setAssignModal] = useState(false);
  const [assignUserId, setAssignUserId] = useState('');
  const [assignShiftId, setAssignShiftId] = useState('');
  const [assigning, setAssigning] = useState(false);

  // Add Holiday Modal
  const [holidayModal, setHolidayModal] = useState(false);
  const [holName, setHolName] = useState('');
  const [holDate, setHolDate] = useState('');
  const [holType, setHolType] = useState<'COMPANY' | 'PUBLIC'>('COMPANY');
  const [savingHol, setSavingHol] = useState(false);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [sRes, hRes, uRes] = await Promise.all([
        apiFetch<{ shifts: Shift[] }>('/attendance/shifts'),
        apiFetch<{ holidays: Holiday[] }>('/attendance/holidays'),
        apiFetch<{ users: ProjectMemberUser[] }>('/users/options'),
      ]);
      setShifts(sRes.shifts);
      setHolidays(hRes.holidays);
      setUsers(uRes.users);
      if (sRes.shifts[0]) setAssignShiftId(sRes.shifts[0].id);
      if (uRes.users[0]) setAssignUserId(uRes.users[0].id);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to load shifts & holidays', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const toggleOff = (id: string) => {
    setWeeklyOffs((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleCreateShift = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingShift(true);
    try {
      await apiFetch('/attendance/shifts', {
        method: 'POST',
        body: JSON.stringify({
          name: shiftName.trim(),
          startTime,
          endTime,
          graceMinutes: Number(graceMinutes),
          weeklyOffs: weeklyOffs.join(','),
        }),
      });
      showToast('Shift created');
      setShiftModal(false);
      setShiftName('');
      fetchAll();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to create shift', 'error');
    } finally {
      setSavingShift(false);
    }
  };

  const handleAssignShift = async (e: React.FormEvent) => {
    e.preventDefault();
    setAssigning(true);
    try {
      const res = await apiFetch<{ message: string }>('/attendance/shifts/assign', {
        method: 'POST',
        body: JSON.stringify({ userId: assignUserId, shiftId: assignShiftId }),
      });
      showToast(res.message);
      setAssignModal(false);
      fetchAll();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to assign shift', 'error');
    } finally {
      setAssigning(false);
    }
  };

  const handleAddHoliday = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingHol(true);
    try {
      await apiFetch('/attendance/holidays', {
        method: 'POST',
        body: JSON.stringify({ name: holName.trim(), date: holDate, type: holType }),
      });
      showToast('Holiday added');
      setHolidayModal(false);
      setHolName('');
      setHolDate('');
      fetchAll();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to add holiday', 'error');
    } finally {
      setSavingHol(false);
    }
  };

  const handleDeleteHoliday = async (id: string) => {
    try {
      await apiFetch(`/attendance/holidays/${id}`, { method: 'DELETE' });
      showToast('Holiday removed');
      fetchAll();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to delete holiday', 'error');
    }
  };

  if (loading) return <PageLoader label="Loading shifts and holidays..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Shift &amp; Holiday Roster
          </h1>
          <p className="text-sm text-slate-500">
            Configure work shifts, weekly offs, employee assignments, and company holidays.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setAssignModal(true)}>
            <UserPlus className="w-4 h-4" /> Assign Shift
          </Button>
          <Button variant="secondary" onClick={() => setHolidayModal(true)}>
            <Calendar className="w-4 h-4" /> Add Holiday
          </Button>
          <Button onClick={() => setShiftModal(true)} className="bg-blue-600 hover:bg-blue-700">
            <Plus className="w-4 h-4" /> Create Shift
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Shifts */}
        <div className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
          <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-3.5">
            <CalendarClock className="w-4 h-4 text-blue-600" />
            <h2 className="text-sm font-semibold text-slate-900">Work Shifts ({shifts.length})</h2>
          </div>
          <div className="divide-y divide-slate-100">
            {shifts.map((s) => {
              const offs = s.weeklyOffs
                .split(',')
                .map((id) => WEEKDAYS.find((w) => w.id === id.trim())?.label)
                .filter(Boolean)
                .join(', ');
              return (
                <div key={s.id} className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-slate-900">{s.name}</span>
                      <Badge variant="indigo">
                        {s.startTime} – {s.endTime}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      Grace: {s.graceMinutes}m · Weekly Offs: {offs || 'None'}
                    </p>
                  </div>
                  <span className="text-xs font-medium text-slate-600">
                    {s._count?.users ?? 0} assigned
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Holidays */}
        <div className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
          <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-3.5">
            <Calendar className="w-4 h-4 text-blue-600" />
            <h2 className="text-sm font-semibold text-slate-900">
              Company &amp; Public Holidays ({holidays.length})
            </h2>
          </div>
          <div className="divide-y divide-slate-100">
            {holidays.map((h) => (
              <div key={h.id} className="p-4 flex items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm text-slate-900">{h.name}</span>
                    <Badge variant={h.type === 'PUBLIC' ? 'sky' : 'indigo'}>{h.type}</Badge>
                  </div>
                  <p className="mt-0.5 text-xs font-mono text-slate-500">{h.date}</p>
                </div>
                <button
                  onClick={() => handleDeleteHoliday(h.id)}
                  className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                  title="Delete holiday"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Create Shift Modal */}
      <Modal open={shiftModal} onClose={() => setShiftModal(false)} title="Create Work Shift">
        <form onSubmit={handleCreateShift} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Shift Name</label>
            <input
              type="text"
              value={shiftName}
              onChange={(e) => setShiftName(e.target.value)}
              placeholder="e.g. Evening Shift"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              required
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Start Time</label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">End Time</label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Grace (min)</label>
              <input
                type="number"
                min={0}
                max={120}
                value={graceMinutes}
                onChange={(e) => setGraceMinutes(parseInt(e.target.value, 10) || 0)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Weekly Off Days</label>
            <div className="flex flex-wrap gap-1.5">
              {WEEKDAYS.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => toggleOff(d.id)}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                    weeklyOffs.includes(d.id)
                      ? 'border-blue-600 bg-blue-50 text-blue-700'
                      : 'border-slate-200 text-slate-600'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setShiftModal(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={savingShift} className="bg-blue-600 hover:bg-blue-700">
              Create Shift
            </Button>
          </div>
        </form>
      </Modal>

      {/* Assign Shift Modal */}
      <Modal open={assignModal} onClose={() => setAssignModal(false)} title="Assign Shift to Employee">
        <form onSubmit={handleAssignShift} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Employee</label>
            <select
              value={assignUserId}
              onChange={(e) => setAssignUserId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.email})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Shift</label>
            <select
              value={assignShiftId}
              onChange={(e) => setAssignShiftId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              {shifts.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.startTime} – {s.endTime})
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setAssignModal(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={assigning} className="bg-blue-600 hover:bg-blue-700">
              Assign Shift
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add Holiday Modal */}
      <Modal open={holidayModal} onClose={() => setHolidayModal(false)} title="Add Holiday">
        <form onSubmit={handleAddHoliday} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Holiday Name</label>
            <input
              type="text"
              value={holName}
              onChange={(e) => setHolName(e.target.value)}
              placeholder="e.g. Independence Day"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Date</label>
              <input
                type="date"
                value={holDate}
                onChange={(e) => setHolDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Type</label>
              <select
                value={holType}
                onChange={(e) => setHolType(e.target.value as 'COMPANY' | 'PUBLIC')}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="COMPANY">Company</option>
                <option value="PUBLIC">Public</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setHolidayModal(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={savingHol} className="bg-blue-600 hover:bg-blue-700">
              Add Holiday
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
