import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  LogIn,
  LogOut,
  Coffee,
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  AlertCircle,
  CheckCircle2,
  Laptop,
  Building2,
  Users,
  UserCircle,
  Pencil,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import type {
  AttendanceCalendarDay,
  AttendanceDashboardData,
  AttendanceRecord,
  Shift,
} from '../types';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Avatar } from '../components/ui/Avatar';
import { Modal } from '../components/ui/Modal';
import { PageLoader } from '../components/ui/Spinner';

const STATUS_STYLE: Record<string, { bg: string; text: string; dot: string; label: string }> = {
  PRESENT: { bg: 'bg-emerald-50 border-emerald-200', text: 'text-emerald-700', dot: 'bg-emerald-500', label: 'Present' },
  ABSENT: { bg: 'bg-rose-50 border-rose-200', text: 'text-rose-700', dot: 'bg-rose-500', label: 'Absent' },
  HALF_DAY: { bg: 'bg-amber-50 border-amber-200', text: 'text-amber-700', dot: 'bg-amber-500', label: 'Half Day' },
  LEAVE: { bg: 'bg-blue-50 border-blue-200', text: 'text-blue-700', dot: 'bg-blue-500', label: 'Leave' },
  WEEKLY_OFF: { bg: 'bg-slate-100 border-slate-200', text: 'text-slate-600', dot: 'bg-slate-400', label: 'Weekly Off' },
  HOLIDAY: { bg: 'bg-purple-50 border-purple-200', text: 'text-purple-700', dot: 'bg-purple-500', label: 'Holiday' },
  WFH: { bg: 'bg-cyan-50 border-cyan-200', text: 'text-cyan-700', dot: 'bg-cyan-500', label: 'Work From Home' },
  LATE: { bg: 'bg-orange-50 border-orange-200', text: 'text-orange-700', dot: 'bg-orange-500', label: 'Late Coming' },
  UPCOMING: { bg: 'bg-white border-slate-100', text: 'text-slate-400', dot: 'bg-slate-200', label: 'Upcoming' },
};

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

interface TeamRow {
  id: string;
  name: string;
  email: string;
  employeeCode: string | null;
  department: string | null;
  jobTitle: string | null;
  avatarColor: string;
  shift: { name: string; startTime: string; endTime: string } | null;
  record: AttendanceRecord | null;
}

export const AttendanceDashboardPage: React.FC = () => {
  const { user, hasPermission } = useAuth();
  const { showToast } = useToast();

  const [now, setNow] = useState(new Date());
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'my' | 'team'>('my');

  const [todayState, setTodayState] = useState<{
    date: string;
    record: AttendanceRecord | null;
    shift: Shift | null;
    holiday: { name: string } | null;
    isWeeklyOff: boolean;
  } | null>(null);
  const [dashboard, setDashboard] = useState<AttendanceDashboardData | null>(null);
  const [teamRows, setTeamRows] = useState<TeamRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [workMode, setWorkMode] = useState<'OFFICE' | 'WFH'>('OFFICE');
  const [punching, setPunching] = useState(false);

  // Day Detail / Correction / Admin Edit Modal
  const [selectedDay, setSelectedDay] = useState<AttendanceCalendarDay | null>(null);
  const [correctionOpen, setCorrectionOpen] = useState(false);
  const [corrCheckIn, setCorrCheckIn] = useState('09:00');
  const [corrCheckOut, setCorrCheckOut] = useState('18:00');
  const [corrStatus, setCorrStatus] = useState<'PRESENT' | 'WFH' | 'HALF_DAY'>('PRESENT');
  const [corrReason, setCorrReason] = useState('');
  const [submittingCorr, setSubmittingCorr] = useState(false);

  // Admin/Manager direct edit modal
  const [editOpen, setEditOpen] = useState(false);
  const [editStatus, setEditStatus] = useState<AttendanceRecord['status']>('PRESENT');
  const [editIn, setEditIn] = useState('09:00');
  const [editOut, setEditOut] = useState('18:00');
  const [editReason, setEditReason] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const canCreate = hasPermission('attendance', 'create');
  const canEdit = hasPermission('attendance', 'edit');
  const isAdminOrManager = Boolean(user && (user.role.level <= 3 || canEdit));

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const targetId = selectedUserId || user?.id || '';
      const [todayRes, dashRes] = await Promise.all([
        apiFetch<typeof todayState>('/attendance/today'),
        apiFetch<AttendanceDashboardData>(
          `/attendance/dashboard?month=${month}${targetId ? `&userId=${targetId}` : ''}`
        ),
      ]);
      setTodayState(todayRes);
      setDashboard(dashRes);

      if (isAdminOrManager) {
        const teamRes = await apiFetch<{ rows: TeamRow[] }>('/attendance/team');
        setTeamRows(teamRes.rows);
      }
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to load attendance data', 'error');
    } finally {
      setLoading(false);
    }
  }, [month, selectedUserId, user?.id, isAdminOrManager, showToast]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const shiftMonth = (delta: number) => {
    const [y, m] = month.split('-').map((n) => parseInt(n, 10));
    const d = new Date(y, m - 1 + delta, 1);
    setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  };

  const handleCheckIn = async () => {
    setPunching(true);
    try {
      await apiFetch('/attendance/check-in', {
        method: 'POST',
        body: JSON.stringify({ workMode }),
      });
      showToast(`Checked in (${workMode})`);
      fetchAll();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Check-in failed', 'error');
    } finally {
      setPunching(false);
    }
  };

  const handleBreakToggle = async () => {
    setPunching(true);
    try {
      const res = await apiFetch<{ record: AttendanceRecord }>('/attendance/break-toggle', {
        method: 'POST',
      });
      showToast(res.record.breakStart ? 'Break started' : 'Break ended');
      fetchAll();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Break toggle failed', 'error');
    } finally {
      setPunching(false);
    }
  };

  const handleCheckOut = async () => {
    setPunching(true);
    try {
      await apiFetch('/attendance/check-out', { method: 'POST' });
      showToast('Checked out successfully');
      fetchAll();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Check-out failed', 'error');
    } finally {
      setPunching(false);
    }
  };

  const handleRequestCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDay) return;
    setSubmittingCorr(true);
    try {
      await apiFetch('/attendance/corrections', {
        method: 'POST',
        body: JSON.stringify({
          date: selectedDay.date,
          requestedCheckIn: `${selectedDay.date}T${corrCheckIn}:00`,
          requestedCheckOut: `${selectedDay.date}T${corrCheckOut}:00`,
          requestedStatus: corrStatus,
          reason: corrReason.trim(),
        }),
      });
      showToast('Correction request submitted for approval');
      setCorrectionOpen(false);
      setSelectedDay(null);
      setCorrReason('');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to submit correction', 'error');
    } finally {
      setSubmittingCorr(false);
    }
  };

  const handleAdminEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDay || !dashboard) return;
    setSavingEdit(true);
    try {
      await apiFetch(`/attendance/record/${dashboard.employee.id}/${selectedDay.date}`, {
        method: 'PUT',
        body: JSON.stringify({
          status: editStatus,
          checkIn: editIn ? `${selectedDay.date}T${editIn}:00` : null,
          checkOut: editOut ? `${selectedDay.date}T${editOut}:00` : null,
          reason: editReason.trim(),
        }),
      });
      showToast('Attendance updated & audit log recorded');
      setEditOpen(false);
      setSelectedDay(null);
      setEditReason('');
      fetchAll();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to update attendance', 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  if (loading && !dashboard) return <PageLoader label="Loading attendance dashboard..." />;

  const todayRec = todayState?.record;
  const firstDow = dashboard?.calendar[0]?.dayOfWeek ?? 0;
  const summary = dashboard?.summary;
  const totalHours = summary ? (summary.totalWorkingMinutes / 60).toFixed(1) : '0.0';

  const statusChartBars = summary
    ? [
        { label: 'Present', count: summary.present - summary.wfh - summary.late, color: 'bg-emerald-500' },
        { label: 'WFH', count: summary.wfh, color: 'bg-cyan-500' },
        { label: 'Late', count: summary.late, color: 'bg-orange-500' },
        { label: 'Half Day', count: summary.halfDay, color: 'bg-amber-500' },
        { label: 'Leave', count: summary.leave, color: 'bg-blue-500' },
        { label: 'Absent', count: summary.absent, color: 'bg-rose-500' },
      ]
    : [];

  return (
    <div className="space-y-6">
      {/* Top Banner: Title, Live Clock & Check-In/Out Console */}
      <div className="rounded-xl border border-blue-200 bg-gradient-to-r from-blue-600 to-blue-700 p-5 text-white shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-blue-100 text-xs font-medium">
              <CalendarIcon className="w-3.5 h-3.5" />
              <span>
                {now.toLocaleDateString(undefined, {
                  weekday: 'long',
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                })}
              </span>
              {todayState?.shift && (
                <>
                  <span>·</span>
                  <span>
                    {todayState.shift.name} ({todayState.shift.startTime} – {todayState.shift.endTime})
                  </span>
                </>
              )}
            </div>
            <div className="mt-1 flex items-baseline gap-3">
              <h1 className="text-2xl font-bold tracking-tight">Attendance Dashboard</h1>
              <span className="font-mono text-lg font-semibold text-blue-100">
                {now.toLocaleTimeString()}
              </span>
            </div>
          </div>

          {canCreate && (
            <div className="flex flex-wrap items-center gap-2.5 bg-white/10 backdrop-blur rounded-xl p-2.5 border border-white/15">
              {!todayRec?.checkIn ? (
                <>
                  <div className="flex rounded-lg bg-blue-800/60 p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setWorkMode('OFFICE')}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium cursor-pointer ${
                        workMode === 'OFFICE' ? 'bg-white text-blue-700' : 'text-blue-100'
                      }`}
                    >
                      <Building2 className="w-3.5 h-3.5" /> Office
                    </button>
                    <button
                      type="button"
                      onClick={() => setWorkMode('WFH')}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium cursor-pointer ${
                        workMode === 'WFH' ? 'bg-white text-blue-700' : 'text-blue-100'
                      }`}
                    >
                      <Laptop className="w-3.5 h-3.5" /> WFH
                    </button>
                  </div>
                  <Button
                    onClick={handleCheckIn}
                    loading={punching}
                    className="bg-emerald-500 hover:bg-emerald-600 text-white border-none"
                  >
                    <LogIn className="w-4 h-4" />
                    Check In
                  </Button>
                </>
              ) : !todayRec.checkOut ? (
                <>
                  <div className="px-2 text-xs">
                    <span className="text-blue-100 block">Checked in at</span>
                    <span className="font-semibold">
                      {new Date(todayRec.checkIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <Button
                    onClick={handleBreakToggle}
                    loading={punching}
                    variant="secondary"
                    size="sm"
                    className="bg-white/95 text-slate-800 border-none"
                  >
                    <Coffee className="w-3.5 h-3.5" />
                    {todayRec.breakStart ? 'End Break' : `Break (${todayRec.breakMinutes}m)`}
                  </Button>
                  <Button
                    onClick={handleCheckOut}
                    loading={punching}
                    className="bg-rose-500 hover:bg-rose-600 text-white border-none"
                  >
                    <LogOut className="w-4 h-4" />
                    Check Out
                  </Button>
                </>
              ) : (
                <div className="flex items-center gap-3 px-2 text-xs">
                  <CheckCircle2 className="w-5 h-5 text-emerald-300" />
                  <div>
                    <p className="font-semibold">Completed for Today</p>
                    <p className="text-blue-100">
                      Worked {(todayRec.workingMinutes / 60).toFixed(1)} hrs · Break {todayRec.breakMinutes}m
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* View Switcher & Employee Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-lg bg-white border border-slate-200 p-1 w-fit">
          <button
            onClick={() => setActiveTab('my')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
              activeTab === 'my' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Attendance Calendar
          </button>
          {isAdminOrManager && (
            <button
              onClick={() => setActiveTab('team')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                activeTab === 'team' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Users className="w-3.5 h-3.5" /> Team Daily Roster
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {isAdminOrManager && teamRows.length > 0 && activeTab === 'my' && (
            <select
              value={selectedUserId || user?.id || ''}
              onChange={(e) => setSelectedUserId(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              {teamRows.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.employeeCode ? `${emp.employeeCode} — ` : ''}
                  {emp.name}
                </option>
              ))}
            </select>
          )}
          {dashboard && (
            <Link
              to={`/employees/${dashboard.employee.id}/attendance`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-blue-600 hover:bg-blue-50"
            >
              <UserCircle className="w-3.5 h-3.5" /> View Full Profile
            </Link>
          )}
        </div>
      </div>

      {activeTab === 'team' && isAdminOrManager ? (
        /* Team Daily Roster */
        <div className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-3.5 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Today&apos;s Team Attendance ({teamRows.length} employees)
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Shift</th>
                  <th className="px-4 py-3">Check In</th>
                  <th className="px-4 py-3">Check Out</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Profile</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {teamRows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={row.name} color={row.avatarColor} size="sm" />
                        <div>
                          <p className="font-medium text-slate-900">{row.name}</p>
                          <p className="text-xs text-slate-500">{row.employeeCode || row.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{row.department || 'General'}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {row.shift ? `${row.shift.name} (${row.shift.startTime})` : 'Default'}
                    </td>
                    <td className="px-4 py-3 text-xs font-mono text-slate-700">
                      {row.record?.checkIn
                        ? new Date(row.record.checkIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                        : '—'}
                    </td>
                    <td className="px-4 py-3 text-xs font-mono text-slate-700">
                      {row.record?.checkOut
                        ? new Date(row.record.checkOut).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                        : '—'}
                    </td>
                    <td className="px-4 py-3">
                      {row.record ? (
                        <Badge
                          variant={
                            row.record.status === 'PRESENT'
                              ? 'emerald'
                              : row.record.status === 'LATE'
                              ? 'amber'
                              : row.record.status === 'WFH'
                              ? 'sky'
                              : 'neutral'
                          }
                        >
                          {row.record.status}
                        </Badge>
                      ) : (
                        <Badge variant="neutral">Not Checked In</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        to={`/employees/${row.id}/attendance`}
                        className="text-xs font-medium text-blue-600 hover:text-blue-700"
                      >
                        Time &amp; Attendance →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Personal / Selected Employee Calendar & KPIs */
        <>
          {/* KPI Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium text-slate-500">Present</p>
              <p className="mt-1 text-2xl font-bold text-emerald-600">{summary?.present ?? 0}</p>
              <p className="text-[11px] text-slate-400">Incl. {summary?.wfh ?? 0} WFH</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium text-slate-500">Absent</p>
              <p className="mt-1 text-2xl font-bold text-rose-600">{summary?.absent ?? 0}</p>
              <p className="text-[11px] text-slate-400">Unplanned</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium text-slate-500">Half Day</p>
              <p className="mt-1 text-2xl font-bold text-amber-600">{summary?.halfDay ?? 0}</p>
              <p className="text-[11px] text-slate-400">&lt; 4 hrs logged</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium text-slate-500">Leaves</p>
              <p className="mt-1 text-2xl font-bold text-blue-600">{summary?.leave ?? 0}</p>
              <p className="text-[11px] text-slate-400">
                Bal: {dashboard?.employee.leaveBalance ?? 0}d
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium text-slate-500">Attendance %</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {summary?.attendancePercentage ?? 0}%
              </p>
              <p className="text-[11px] text-slate-400">
                {summary?.workingDaysElapsed ?? 0} work days
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium text-slate-500">Working Hours</p>
              <p className="mt-1 text-2xl font-bold text-blue-700">{totalHours}h</p>
              <p className="text-[11px] text-slate-400">
                {summary?.lateArrivals ?? 0} late · {summary?.earlyDepartures ?? 0} early
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Monthly Calendar */}
            <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => shiftMonth(-1)}
                    className="rounded-lg border border-slate-200 p-1.5 hover:bg-slate-50 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <h2 className="text-sm font-bold text-slate-900 min-w-[130px] text-center">
                    {new Date(`${month}-01T00:00:00`).toLocaleDateString(undefined, {
                      month: 'long',
                      year: 'numeric',
                    })}
                  </h2>
                  <button
                    onClick={() => shiftMonth(1)}
                    className="rounded-lg border border-slate-200 p-1.5 hover:bg-slate-50 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                {/* Color Legend */}
                <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-slate-600">
                  {(['PRESENT', 'ABSENT', 'HALF_DAY', 'LEAVE', 'WFH', 'LATE', 'HOLIDAY', 'WEEKLY_OFF'] as const).map(
                    (k) => (
                      <span key={k} className="inline-flex items-center gap-1">
                        <span className={`w-2 h-2 rounded-full ${STATUS_STYLE[k].dot}`} />
                        {STATUS_STYLE[k].label}
                      </span>
                    )
                  )}
                </div>
              </div>

              <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold text-slate-400 mb-1.5">
                {DAY_NAMES.map((d) => (
                  <div key={d} className="py-1">
                    {d}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1.5">
                {Array.from({ length: firstDow }).map((_, idx) => (
                  <div key={`empty-${idx}`} className="h-16 sm:h-20 rounded-lg bg-slate-50/50" />
                ))}

                {dashboard?.calendar.map((day) => {
                  const st = STATUS_STYLE[day.status] || STATUS_STYLE.UPCOMING;
                  return (
                    <button
                      key={day.date}
                      type="button"
                      onClick={() => setSelectedDay(day)}
                      className={`h-16 sm:h-20 rounded-lg border p-1.5 text-left flex flex-col justify-between transition-all hover:ring-2 hover:ring-blue-400/40 cursor-pointer ${st.bg}`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className={`text-xs font-bold ${st.text}`}>{day.day}</span>
                        <span className={`w-2 h-2 rounded-full ${st.dot}`} />
                      </div>
                      <div className="min-w-0">
                        <p className={`truncate text-[10px] font-semibold ${st.text}`}>
                          {day.holidayName || st.label}
                        </p>
                        {day.record?.workingMinutes ? (
                          <p className="text-[10px] text-slate-500">
                            {(day.record.workingMinutes / 60).toFixed(1)}h
                          </p>
                        ) : null}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right Sidebar: Monthly Breakdown & Upcoming Holidays */}
            <div className="space-y-6">
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
                <h3 className="text-sm font-semibold text-slate-900 mb-3">
                  Monthly Attendance Breakdown
                </h3>
                <div className="space-y-2.5">
                  {statusChartBars.map((bar) => {
                    const pct =
                      summary && summary.workingDaysElapsed > 0
                        ? Math.min(100, Math.round((bar.count / summary.workingDaysElapsed) * 100))
                        : 0;
                    return (
                      <div key={bar.label}>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="text-slate-600">{bar.label}</span>
                          <span className="font-semibold text-slate-900">{bar.count}d</span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                          <div className={`h-full rounded-full ${bar.color}`} style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
                <h3 className="text-sm font-semibold text-slate-900 mb-3">Upcoming Holidays</h3>
                {!dashboard?.upcomingHolidays.length ? (
                  <p className="text-xs text-slate-500">No upcoming holidays scheduled.</p>
                ) : (
                  <div className="space-y-2.5">
                    {dashboard.upcomingHolidays.map((h) => (
                      <div
                        key={h.id}
                        className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-3 py-2"
                      >
                        <div>
                          <p className="text-xs font-semibold text-slate-900">{h.name}</p>
                          <p className="text-[11px] text-slate-500">{h.date}</p>
                        </div>
                        <Badge variant="indigo">{h.type}</Badge>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {/* Day Detail Modal */}
      <Modal
        open={Boolean(selectedDay)}
        onClose={() => {
          setSelectedDay(null);
          setCorrectionOpen(false);
          setEditOpen(false);
        }}
        title={selectedDay ? `Attendance Details — ${selectedDay.date}` : ''}
      >
        {selectedDay && (
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-lg bg-slate-50 p-3 border border-slate-200">
              <div>
                <p className="text-xs text-slate-500">Status</p>
                <p className="text-sm font-bold text-slate-900">
                  {selectedDay.holidayName || STATUS_STYLE[selectedDay.status]?.label || selectedDay.status}
                </p>
              </div>
              {selectedDay.record && (
                <div className="text-right text-xs text-slate-600">
                  <p>Worked: {(selectedDay.record.workingMinutes / 60).toFixed(2)} hrs</p>
                  <p>Break: {selectedDay.record.breakMinutes} mins</p>
                </div>
              )}
            </div>

            {selectedDay.record && (
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg border border-slate-200 p-2.5">
                  <span className="text-slate-400 block">Check In</span>
                  <span className="font-mono font-semibold text-slate-800">
                    {selectedDay.record.checkIn
                      ? new Date(selectedDay.record.checkIn).toLocaleTimeString()
                      : '—'}
                  </span>
                </div>
                <div className="rounded-lg border border-slate-200 p-2.5">
                  <span className="text-slate-400 block">Check Out</span>
                  <span className="font-mono font-semibold text-slate-800">
                    {selectedDay.record.checkOut
                      ? new Date(selectedDay.record.checkOut).toLocaleTimeString()
                      : '—'}
                  </span>
                </div>
                {selectedDay.record.lateMinutes > 0 && (
                  <div className="rounded-lg border border-orange-200 bg-orange-50 p-2.5 text-orange-700">
                    Late Arrival: {selectedDay.record.lateMinutes} mins
                  </div>
                )}
                {selectedDay.record.earlyDepartureMinutes > 0 && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-amber-700">
                    Early Departure: {selectedDay.record.earlyDepartureMinutes} mins
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-100">
              {canCreate && dashboard?.employee.id === user?.id && !correctionOpen && !editOpen && (
                <Button variant="secondary" size="sm" onClick={() => setCorrectionOpen(true)}>
                  <AlertCircle className="w-3.5 h-3.5" /> Request Correction
                </Button>
              )}
              {canEdit &&
                (user?.role.level! <= 2 || dashboard?.employee.id !== user?.id) &&
                !editOpen &&
                !correctionOpen && (
                  <Button
                    size="sm"
                    onClick={() => {
                      setEditStatus((selectedDay.record?.status as AttendanceRecord['status']) || 'PRESENT');
                      setEditOpen(true);
                    }}
                  >
                    <Pencil className="w-3.5 h-3.5" /> Admin Edit (Audit)
                  </Button>
                )}
            </div>

            {correctionOpen && (
              <form onSubmit={handleRequestCorrection} className="space-y-3 border-t border-slate-200 pt-3">
                <p className="text-xs font-semibold text-slate-800">Submit Attendance Correction</p>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">Status</label>
                    <select
                      value={corrStatus}
                      onChange={(e) => setCorrStatus(e.target.value as 'PRESENT' | 'WFH' | 'HALF_DAY')}
                      className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs bg-white"
                    >
                      <option value="PRESENT">Present</option>
                      <option value="WFH">WFH</option>
                      <option value="HALF_DAY">Half Day</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">Check In</label>
                    <input
                      type="time"
                      value={corrCheckIn}
                      onChange={(e) => setCorrCheckIn(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">Check Out</label>
                    <input
                      type="time"
                      value={corrCheckOut}
                      onChange={(e) => setCorrCheckOut(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                    />
                  </div>
                </div>
                <textarea
                  rows={2}
                  value={corrReason}
                  onChange={(e) => setCorrReason(e.target.value)}
                  placeholder="Reason for correction (min 5 chars)..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  required
                />
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="secondary" size="sm" onClick={() => setCorrectionOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" size="sm" loading={submittingCorr}>
                    Submit Request
                  </Button>
                </div>
              </form>
            )}

            {editOpen && (
              <form onSubmit={handleAdminEdit} className="space-y-3 border-t border-slate-200 pt-3">
                <p className="text-xs font-semibold text-slate-800">Direct Attendance Update (Logged in Audit)</p>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">Status</label>
                    <select
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value as AttendanceRecord['status'])}
                      className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs bg-white"
                    >
                      <option value="PRESENT">Present</option>
                      <option value="WFH">WFH</option>
                      <option value="LATE">Late</option>
                      <option value="HALF_DAY">Half Day</option>
                      <option value="ABSENT">Absent</option>
                      <option value="LEAVE">Leave</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">Check In</label>
                    <input
                      type="time"
                      value={editIn}
                      onChange={(e) => setEditIn(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">Check Out</label>
                    <input
                      type="time"
                      value={editOut}
                      onChange={(e) => setEditOut(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                    />
                  </div>
                </div>
                <textarea
                  rows={2}
                  value={editReason}
                  onChange={(e) => setEditReason(e.target.value)}
                  placeholder="Audit reason (required, min 3 chars)..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  required
                />
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="secondary" size="sm" onClick={() => setEditOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" size="sm" loading={savingEdit}>
                    Save &amp; Log Audit
                  </Button>
                </div>
              </form>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};
