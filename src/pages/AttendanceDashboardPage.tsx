import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  Users,
  Pencil,
  Download,
  Upload,
  CalendarPlus,
} from 'lucide-react';
import { API_BASE_URL, apiFetch, getAccessToken } from '../lib/api';
import type {
  AttendanceCalendarResponse,
  AttendanceCorrectionItem,
  AttendanceMyMonth,
  AttendanceRecord,
  PageResult,
  UserItem,
} from '../types';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { PageLoader } from '../components/ui/Spinner';

const STATUS_STYLE: Record<string, { bg: string; text: string; dot: string; label: string }> = {
  PRESENT: { bg: 'bg-emerald-50 border-emerald-200', text: 'text-emerald-700', dot: 'bg-emerald-500', label: 'Present' },
  HALF_DAY: { bg: 'bg-amber-50 border-amber-200', text: 'text-amber-700', dot: 'bg-amber-500', label: 'Half Day' },
  LEAVE: { bg: 'bg-blue-50 border-blue-200', text: 'text-blue-700', dot: 'bg-blue-500', label: 'Leave' },
  HOLIDAY: { bg: 'bg-purple-50 border-purple-200', text: 'text-purple-700', dot: 'bg-purple-500', label: 'Holiday' },
  WEEKEND: { bg: 'bg-slate-100 border-slate-200', text: 'text-slate-600', dot: 'bg-slate-400', label: 'Weekend' },
  ABSENT: { bg: 'bg-rose-50 border-rose-200', text: 'text-rose-700', dot: 'bg-rose-500', label: 'Absent' },
  UNDECIDED: { bg: 'bg-white border-slate-100', text: 'text-slate-400', dot: 'bg-slate-200', label: '—' },
};

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const AttendanceDashboardPage: React.FC = () => {
  const { user, hasPermission, lastLiveEvent } = useAuth();
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();

  const [now, setNow] = useState(new Date());
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
  const [tab, setTab] = useState<'my' | 'team' | 'corrections'>(() =>
    searchParams.get('tab') === 'corrections' ? 'corrections' : 'my'
  );
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string | null>(null);
  const [selectedDay, setSelectedDay] = useState<AttendanceCalendarResponse['days'][number] | null>(null);

  const [myMonth, setMyMonth] = useState<AttendanceMyMonth | null>(null);
  const [calendar, setCalendar] = useState<AttendanceCalendarResponse | null>(null);
  const [teamRecords, setTeamRecords] = useState<AttendanceRecord[]>([]);
  const [teamUsers, setTeamUsers] = useState<UserItem[]>([]);
  const [myCorrections, setMyCorrections] = useState<AttendanceCorrectionItem[]>([]);
  const [teamCorrections, setTeamCorrections] = useState<AttendanceCorrectionItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Excel Template & Upload (ATTENDANCE_MANAGE)
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [downloadingTpl, setDownloadingTpl] = useState(false);
  const [uploadingSheet, setUploadingSheet] = useState(false);
  const [uploadErrors, setUploadErrors] = useState<Record<string, string> | null>(null);

  // Edit Single Day modal (PUT /attendance/days)
  const [dayModalOpen, setDayModalOpen] = useState(false);
  const [dayUserId, setDayUserId] = useState<number | ''>('');
  const [dayDate, setDayDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [dayIn, setDayIn] = useState('09:30');
  const [dayOut, setDayOut] = useState('18:30');
  const [dayMode, setDayMode] = useState<'OFFICE' | 'HOME'>('OFFICE');
  const [savingDay, setSavingDay] = useState(false);

  // Request Correction modal (employee self-service)
  const [reqCorrOpen, setReqCorrOpen] = useState(false);
  const [reqDate, setReqDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [reqIn, setReqIn] = useState('');
  const [reqOut, setReqOut] = useState('');
  const [reqMode, setReqMode] = useState<'OFFICE' | 'HOME'>('OFFICE');
  const [reqReason, setReqReason] = useState('');
  const [submittingReq, setSubmittingReq] = useState(false);

  // Correct modal
  const [correctTarget, setCorrectTarget] = useState<AttendanceRecord | null>(null);
  const [corrIn, setCorrIn] = useState('');
  const [corrOut, setCorrOut] = useState('');
  const [savingCorr, setSavingCorr] = useState(false);

  const canViewTeam = hasPermission('ATTENDANCE_VIEW');
  const canManage = hasPermission('ATTENDANCE_MANAGE');
  const canApproveCorr = hasPermission('ATTENDANCE_APPROVE');

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const myRes = await apiFetch<AttendanceMyMonth>(`/attendance/my?month=${month}`);
      setMyMonth(myRes);

      const calQuery = selectedUserId
        ? `/attendance/calendar?month=${month}&userId=${selectedUserId}`
        : `/attendance/calendar?month=${month}`;
      apiFetch<AttendanceCalendarResponse>(calQuery)
        .then(setCalendar)
        .catch(() => setCalendar(null));

      if (canViewTeam) {
        const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
          now.getDate()
        ).padStart(2, '0')}`;
        apiFetch<PageResult<AttendanceRecord>>(`/attendance?from=${month}-01&to=${todayStr}&page=0&size=50`)
          .then((r) => setTeamRecords(r.items))
          .catch(() => {});
      }

      apiFetch<PageResult<AttendanceCorrectionItem>>('/attendance/corrections/my?page=0&size=30')
        .then((r) => setMyCorrections(r.items))
        .catch(() => {});

      if (canApproveCorr) {
        apiFetch<PageResult<AttendanceCorrectionItem>>('/attendance/corrections?status=PENDING&page=0&size=30')
          .then((r) => setTeamCorrections(r.items))
          .catch(() => {});
      }
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to load attendance', 'error');
    } finally {
      setLoading(false);
    }
  }, [month, selectedUserId, canViewTeam, canApproveCorr, showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (canViewTeam && hasPermission('USER_VIEW')) {
      apiFetch<PageResult<UserItem>>('/users?active=true&size=100')
        .then((r) => setTeamUsers(r.items))
        .catch(() => {});
    }
  }, [canViewTeam, hasPermission]);

  useEffect(() => {
    if (
      lastLiveEvent &&
      (lastLiveEvent.type === 'ready' ||
        lastLiveEvent.resource === 'ATTENDANCE' ||
        lastLiveEvent.resource === 'HOLIDAY' ||
        lastLiveEvent.resource === 'LEAVE')
    ) {
      loadAll();
    }
  }, [lastLiveEvent, loadAll]);

  const shiftMonth = (delta: number) => {
    const [y, m] = month.split('-').map((n) => parseInt(n, 10));
    const d = new Date(y, m - 1 + delta, 1);
    setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  };

  const handleDownloadTemplate = async () => {
    setDownloadingTpl(true);
    try {
      const token = getAccessToken();
      const res = await fetch(`${API_BASE_URL}/attendance/template?month=${month}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error(`Failed to download template (${res.status})`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `attendance-template-${month}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      showToast(`Downloaded template for ${month}`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Template download failed', 'error');
    } finally {
      setDownloadingTpl(false);
    }
  };

  const handleUploadSheet = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingSheet(true);
    setUploadErrors(null);
    try {
      const token = getAccessToken();
      const form = new FormData();
      form.append('file', file);
      const res = await fetch(`${API_BASE_URL}/attendance/upload`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: form,
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        if (json?.errors && typeof json.errors === 'object') {
          setUploadErrors(json.errors);
        }
        throw new Error(json?.message || `Upload failed (${res.status})`);
      }
      showToast('Monthly attendance sheet uploaded');
      loadAll();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Upload failed', 'error');
    } finally {
      setUploadingSheet(false);
    }
  };

  const handleSaveSingleDay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dayUserId) return;
    setSavingDay(true);
    try {
      await apiFetch('/attendance/days', {
        method: 'PUT',
        body: {
          userId: Number(dayUserId),
          date: dayDate,
          workMode: dayMode,
          ...(dayIn ? { checkInAt: new Date(`${dayDate}T${dayIn}:00`).toISOString() } : {}),
          ...(dayOut ? { checkOutAt: new Date(`${dayDate}T${dayOut}:00`).toISOString() } : {}),
        },
      });
      showToast('Attendance day saved');
      setDayModalOpen(false);
      loadAll();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to save day', 'error');
    } finally {
      setSavingDay(false);
    }
  };

  const openCorrect = (r: AttendanceRecord) => {
    setCorrectTarget(r);
    setCorrIn(r.checkInAt ? r.checkInAt.slice(0, 16) : '');
    setCorrOut(r.checkOutAt ? r.checkOutAt.slice(0, 16) : '');
  };

  const handleSaveCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!correctTarget) return;
    setSavingCorr(true);
    try {
      await apiFetch(`/attendance/${correctTarget.id}`, {
        method: 'PATCH',
        body: {
          ...(corrIn ? { checkInAt: new Date(corrIn).toISOString() } : {}),
          ...(corrOut ? { checkOutAt: new Date(corrOut).toISOString() } : {}),
        },
      });
      showToast('Attendance corrected');
      setCorrectTarget(null);
      loadAll();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to correct attendance', 'error');
    } finally {
      setSavingCorr(false);
    }
  };

  if (loading && !myMonth) return <PageLoader label="Loading attendance..." />;

  const firstDow = calendar?.days[0] ? new Date(`${calendar.days[0].date}T00:00:00`).getDay() : 0;

  return (
    <div className="space-y-5 animate-tab-enter">
      {/* Top Compact Action Strip */}
      <div className="rounded-xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-sm space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
              <CalendarIcon className="w-3.5 h-3.5 text-blue-600" />
              <span>
                {now.toLocaleDateString(undefined, {
                  weekday: 'long',
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                })}
              </span>
              <span>·</span>
              <span className="font-mono font-semibold text-slate-700 tabular-nums">
                {now.toLocaleTimeString()}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">Attendance</h1>
              {myMonth && (
                <Badge variant="indigo">
                  {myMonth.daysPresent}d present · {(myMonth.workedMinutes / 60).toFixed(1)}h this month
                </Badge>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canManage && (
              <>
                <Button
                  size="sm"
                  variant="secondary"
                  loading={downloadingTpl}
                  onClick={handleDownloadTemplate}
                >
                  <Download className="w-3.5 h-3.5" /> Download Template
                </Button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={handleUploadSheet}
                  className="hidden"
                />
                <Button
                  size="sm"
                  variant="secondary"
                  loading={uploadingSheet}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="w-3.5 h-3.5" /> Upload Sheet
                </Button>
                <Button
                  size="sm"
                  className="bg-blue-600 hover:bg-blue-700"
                  onClick={() => {
                    if (!dayUserId && teamUsers[0]) setDayUserId(teamUsers[0].id);
                    setDayModalOpen(true);
                  }}
                >
                  <CalendarPlus className="w-3.5 h-3.5" /> Edit Single Day
                </Button>
              </>
            )}
          </div>
        </div>

        {uploadErrors && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 space-y-1">
            <p className="font-semibold">Sheet upload validation errors:</p>
            <ul className="list-disc pl-5 space-y-0.5 font-mono">
              {Object.entries(uploadErrors).map(([cell, msg]) => (
                <li key={cell}>
                  <strong>{cell}:</strong> {msg}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Tabs & User selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-lg bg-white border border-slate-200 p-1">
          <button
            onClick={() => setTab('my')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
              tab === 'my' ? 'bg-blue-600 text-white' : 'text-slate-600'
            }`}
          >
            Monthly Calendar &amp; Logs
          </button>
          {canViewTeam && (
            <button
              onClick={() => setTab('team')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                tab === 'team' ? 'bg-blue-600 text-white' : 'text-slate-600'
              }`}
            >
              <Users className="w-3.5 h-3.5" /> Team Attendance
            </button>
          )}
          <button
            onClick={() => setTab('corrections')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
              tab === 'corrections' ? 'bg-blue-600 text-white' : 'text-slate-600'
            }`}
          >
            <Pencil className="w-3.5 h-3.5" /> Corrections
            {canApproveCorr && teamCorrections.length > 0 && (
              <span className="rounded-full bg-amber-100 text-amber-800 px-1.5 py-0 text-[10px]">
                {teamCorrections.length}
              </span>
            )}
          </button>
        </div>

        {tab === 'my' && canViewTeam && teamUsers.length > 0 && (
          <select
            value={selectedUserId}
            onChange={(e) => setSelectedUserId(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium"
          >
            <option value="">{user?.fullName} (Me)</option>
            {teamUsers.map((u) => (
              <option key={u.id} value={u.id}>
                {u.fullName} (@{u.username})
              </option>
            ))}
          </select>
        )}
      </div>

      {tab === 'corrections' ? (
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">My Attendance Correction Requests</h2>
            <Button size="sm" onClick={() => setReqCorrOpen(true)} className="bg-blue-600 hover:bg-blue-700">
              Request Correction
            </Button>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
            {myCorrections.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-500">No correction requests submitted yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {myCorrections.map((c) => (
                  <div key={c.id} className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-mono font-semibold text-slate-900">{c.date}</span>
                      <span className="ml-2 text-slate-600">{c.reason}</span>
                      {c.decisionNote && (
                        <p className="text-[11px] text-slate-500 mt-0.5">Note: {c.decisionNote}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={
                          c.status === 'APPROVED'
                            ? 'emerald'
                            : c.status === 'REJECTED'
                            ? 'rose'
                            : c.status === 'PENDING'
                            ? 'amber'
                            : 'neutral'
                        }
                      >
                        {c.status}
                      </Badge>
                      {c.status === 'PENDING' && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-rose-600"
                          onClick={async () => {
                            try {
                              await apiFetch(`/attendance/corrections/${c.id}/cancel`, { method: 'PATCH' });
                              showToast('Correction request cancelled');
                              loadAll();
                            } catch (err: unknown) {
                              showToast(err instanceof Error ? err.message : 'Failed to cancel', 'error');
                            }
                          }}
                        >
                          Cancel
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {canApproveCorr && (
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-slate-900">
                Team Correction Approval Inbox ({teamCorrections.length})
              </h2>
              <div className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
                {teamCorrections.length === 0 ? (
                  <p className="p-6 text-center text-xs text-slate-500">No pending team corrections.</p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {teamCorrections.map((c) => (
                      <div key={c.id} className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                        <div>
                          <p className="font-semibold text-slate-900">
                            {c.user?.fullName} <span className="font-mono text-slate-500">({c.date})</span>
                          </p>
                          <p className="text-slate-600 mt-0.5">{c.reason}</p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Button
                            size="sm"
                            className="bg-emerald-600 hover:bg-emerald-700"
                            onClick={async () => {
                              try {
                                await apiFetch(`/attendance/corrections/${c.id}/approve`, {
                                  method: 'PATCH',
                                  body: { note: 'Approved' },
                                });
                                showToast('Correction approved');
                                loadAll();
                              } catch (err: unknown) {
                                showToast(err instanceof Error ? err.message : 'Failed to approve', 'error');
                              }
                            }}
                          >
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={async () => {
                              try {
                                await apiFetch(`/attendance/corrections/${c.id}/reject`, {
                                  method: 'PATCH',
                                  body: { note: 'Rejected' },
                                });
                                showToast('Correction rejected');
                                loadAll();
                              } catch (err: unknown) {
                                showToast(err instanceof Error ? err.message : 'Failed to reject', 'error');
                              }
                            }}
                          >
                            Reject
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      ) : tab === 'team' && canViewTeam ? (
        <div className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Check In</th>
                  <th className="px-4 py-3">Check Out</th>
                  <th className="px-4 py-3">Worked</th>
                  <th className="px-4 py-3">Corrected By</th>
                  {canManage && <th className="px-4 py-3 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {teamRecords.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-medium text-slate-900">{r.user.fullName}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">{r.date}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">
                      {r.checkInAt ? new Date(r.checkInAt).toLocaleTimeString() : '—'}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">
                      {r.checkOutAt ? new Date(r.checkOutAt).toLocaleTimeString() : '—'}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-slate-800">
                      {r.workedMinutes !== null ? `${(r.workedMinutes / 60).toFixed(1)}h` : '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {r.correctedBy ? r.correctedBy.fullName : '—'}
                    </td>
                    {canManage && (
                      <td className="px-4 py-3 text-right">
                        <Button variant="ghost" size="sm" onClick={() => openCorrect(r)}>
                          <Pencil className="w-3.5 h-3.5" /> Correct
                        </Button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-5 animate-tab-enter">
          {/* Clean Monthly Summary Pills (click to highlight calendar days) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
            {[
              { key: 'PRESENT', label: 'Present', count: calendar ? calendar.totals.PRESENT : myMonth?.daysPresent ?? 0, color: 'text-emerald-600' },
              { key: 'ABSENT', label: 'Absent', count: calendar?.totals.ABSENT ?? 0, color: 'text-rose-600' },
              { key: 'HALF_DAY', label: 'Half Day', count: calendar?.totals.HALF_DAY ?? 0, color: 'text-amber-600' },
              { key: 'LEAVE', label: 'Leave', count: calendar?.totals.LEAVE ?? 0, color: 'text-blue-600' },
              { key: 'HOLIDAY', label: 'Holidays', count: calendar?.totals.HOLIDAY ?? 0, color: 'text-purple-600' },
            ].map((pill) => {
              const active = statusFilter === pill.key;
              return (
                <button
                  key={pill.key}
                  type="button"
                  onClick={() => setStatusFilter((f) => (f === pill.key ? null : pill.key))}
                  className={`text-left rounded-xl border p-3.5 transition-all cursor-pointer ${
                    active
                      ? 'border-blue-500 bg-blue-50/50 ring-1 ring-blue-500/30 shadow-sm'
                      : 'border-slate-200/80 bg-white hover:border-slate-300 shadow-2xs'
                  }`}
                >
                  <p className="text-xs font-medium text-slate-500">{pill.label}</p>
                  <p className={`mt-1 text-xl font-bold tabular-nums ${pill.color}`}>{pill.count}</p>
                </button>
              );
            })}
            <div className="rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-2xs">
              <p className="text-xs font-medium text-slate-500">Late Days</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-amber-600">
                {myMonth?.daysLate ?? 0}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-2xs">
              <p className="text-xs font-medium text-slate-500">Worked</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-blue-700">
                {myMonth ? (myMonth.workedMinutes / 60).toFixed(1) : '0.0'}h
              </p>
            </div>
          </div>

          {/* Monthly Calendar */}
          {calendar ? (
            <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => shiftMonth(-1)}
                    className="rounded-lg border border-slate-200 p-1.5 hover:bg-slate-50 cursor-pointer"
                    aria-label="Previous month"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <h2 className="text-sm font-bold text-slate-900 min-w-[140px] text-center">
                    {new Date(`${month}-01T00:00:00`).toLocaleDateString(undefined, {
                      month: 'long',
                      year: 'numeric',
                    })}
                  </h2>
                  <button
                    onClick={() => shiftMonth(1)}
                    className="rounded-lg border border-slate-200 p-1.5 hover:bg-slate-50 cursor-pointer"
                    aria-label="Next month"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] font-medium text-slate-600">
                  {(['PRESENT', 'ABSENT', 'HALF_DAY', 'LEAVE', 'HOLIDAY', 'WEEKEND'] as const).map((k) => (
                    <span key={k} className="inline-flex items-center gap-1.5 whitespace-nowrap">
                      <span className={`w-2 h-2 rounded-full ${STATUS_STYLE[k].dot}`} />
                      {STATUS_STYLE[k].label}
                    </span>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
                {DAY_NAMES.map((d) => (
                  <div key={d} className="py-1">
                    {d}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1.5">
                {Array.from({ length: firstDow }).map((_, i) => (
                  <div key={`e-${i}`} className="h-16 sm:h-20 rounded-lg bg-slate-50/50" />
                ))}
                {calendar.days.map((d) => {
                  const st = STATUS_STYLE[d.status || 'UNDECIDED'] || STATUS_STYLE.UNDECIDED;
                  const dayNum = parseInt(d.date.slice(8, 10), 10);
                  const dimmed = statusFilter && d.status !== statusFilter;
                  return (
                    <button
                      key={d.date}
                      type="button"
                      onClick={() => setSelectedDay(d)}
                      className={`text-left h-16 sm:h-20 rounded-lg border p-1.5 flex flex-col justify-between transition-all cursor-pointer hover:ring-2 hover:ring-blue-400/50 ${st.bg} ${
                        dimmed ? 'opacity-35' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className={`text-xs font-bold tabular-nums ${st.text}`}>{dayNum}</span>
                        <span className={`w-2 h-2 rounded-full ${st.dot}`} />
                      </div>
                      <p className={`truncate w-full text-[10px] font-semibold ${st.text}`}>
                        {d.holiday?.name || st.label}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            myMonth && (
              <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                <div className="border-b border-slate-200 px-5 py-3 flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-900">
                    My Check-ins ({myMonth.month})
                  </span>
                  <div className="flex gap-1">
                    <Button size="sm" variant="secondary" onClick={() => shiftMonth(-1)}>
                      Prev
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => shiftMonth(1)}>
                      Next
                    </Button>
                  </div>
                </div>
                <div className="divide-y divide-slate-100">
                  {myMonth.days.map((r) => (
                    <div key={r.id} className="px-5 py-3 flex items-center justify-between text-xs">
                      <span className="font-mono font-semibold text-slate-800">{r.date}</span>
                      <span className="text-slate-600">
                        {r.checkInAt ? new Date(r.checkInAt).toLocaleTimeString() : '—'} →{' '}
                        {r.checkOutAt ? new Date(r.checkOutAt).toLocaleTimeString() : '—'}
                      </span>
                      <Badge variant="emerald">
                        {r.workedMinutes !== null ? `${(r.workedMinutes / 60).toFixed(1)}h` : 'Open'}
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>
            )
          )}
        </div>
      )}

      {/* Day Detail Modal */}
      <Modal
        open={Boolean(selectedDay)}
        onClose={() => setSelectedDay(null)}
        title={`Attendance Details — ${selectedDay?.date || ''}`}
        maxWidth="sm"
      >
        {selectedDay && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between rounded-lg bg-slate-50 p-3 border border-slate-200/80">
              <span className="font-medium text-slate-600">Status</span>
              <Badge variant="indigo">
                {(STATUS_STYLE[selectedDay.status || 'UNDECIDED'] || STATUS_STYLE.UNDECIDED).label}
              </Badge>
            </div>
            {selectedDay.holiday && (
              <div className="rounded-lg border border-purple-200 bg-purple-50 p-3 text-purple-800 font-medium">
                Holiday: {selectedDay.holiday.name}
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-slate-200 p-3">
                <span className="text-slate-500 block">Check In</span>
                <span className="font-mono font-semibold text-slate-900">
                  {selectedDay.checkInAt
                    ? new Date(selectedDay.checkInAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                    : '—'}
                </span>
              </div>
              <div className="rounded-lg border border-slate-200 p-3">
                <span className="text-slate-500 block">Check Out</span>
                <span className="font-mono font-semibold text-slate-900">
                  {selectedDay.checkOutAt
                    ? new Date(selectedDay.checkOutAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                    : '—'}
                </span>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <Button variant="secondary" size="sm" onClick={() => setSelectedDay(null)}>
                Close
              </Button>
              <Button
                size="sm"
                className="bg-blue-600 hover:bg-blue-700"
                onClick={() => {
                  setReqDate(selectedDay.date);
                  setSelectedDay(null);
                  setReqCorrOpen(true);
                }}
              >
                Request Correction
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Request Attendance Correction Modal */}
      <Modal
        open={reqCorrOpen}
        onClose={() => setReqCorrOpen(false)}
        title="Request Attendance Correction"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setSubmittingReq(true);
            try {
              await apiFetch('/attendance/corrections', {
                method: 'POST',
                body: {
                  date: reqDate,
                  ...(reqIn ? { checkInAt: new Date(`${reqDate}T${reqIn}:00`).toISOString() } : {}),
                  ...(reqOut ? { checkOutAt: new Date(`${reqDate}T${reqOut}:00`).toISOString() } : {}),
                  workMode: reqMode,
                  reason: reqReason.trim(),
                },
              });
              showToast('Correction request submitted');
              setReqCorrOpen(false);
              setReqReason('');
              loadAll();
            } catch (err: unknown) {
              showToast(err instanceof Error ? err.message : 'Failed to submit request', 'error');
            } finally {
              setSubmittingReq(false);
            }
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Date</label>
              <input
                type="date"
                value={reqDate}
                onChange={(e) => setReqDate(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Work Mode</label>
              <select
                value={reqMode}
                onChange={(e) => setReqMode(e.target.value as 'OFFICE' | 'HOME')}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="OFFICE">Office</option>
                <option value="HOME">Work From Home</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Check In Time</label>
              <input
                type="time"
                value={reqIn}
                onChange={(e) => setReqIn(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Check Out Time</label>
              <input
                type="time"
                value={reqOut}
                onChange={(e) => setReqOut(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Reason</label>
            <textarea
              rows={2}
              value={reqReason}
              onChange={(e) => setReqReason(e.target.value)}
              required
              placeholder="e.g., Forgot to punch out"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setReqCorrOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submittingReq} className="bg-blue-600 hover:bg-blue-700">
              Submit Request
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Single Day Modal (PUT /attendance/days) */}
      <Modal
        open={dayModalOpen}
        onClose={() => setDayModalOpen(false)}
        title="Edit Single Day Attendance"
        maxWidth="sm"
      >
        <form onSubmit={handleSaveSingleDay} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Employee</label>
            <select
              value={dayUserId}
              onChange={(e) => setDayUserId(Number(e.target.value))}
              required
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="">Select employee...</option>
              {teamUsers.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.fullName} (@{u.username})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Date</label>
              <input
                type="date"
                value={dayDate}
                onChange={(e) => setDayDate(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Work Mode</label>
              <select
                value={dayMode}
                onChange={(e) => setDayMode(e.target.value as 'OFFICE' | 'HOME')}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="OFFICE">Office</option>
                <option value="HOME">Work From Home</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Check In</label>
              <input
                type="time"
                value={dayIn}
                onChange={(e) => setDayIn(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Check Out</label>
              <input
                type="time"
                value={dayOut}
                onChange={(e) => setDayOut(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setDayModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={savingDay} className="bg-blue-600 hover:bg-blue-700">
              Save Day
            </Button>
          </div>
        </form>
      </Modal>

      {/* Correct Attendance Modal */}
      <Modal
        open={Boolean(correctTarget)}
        onClose={() => setCorrectTarget(null)}
        title={`Correct Attendance — ${correctTarget?.user.fullName || ''} (${correctTarget?.date || ''})`}
      >
        <form onSubmit={handleSaveCorrection} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Check In (Local)</label>
            <input
              type="datetime-local"
              value={corrIn}
              onChange={(e) => setCorrIn(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Check Out (Local)</label>
            <input
              type="datetime-local"
              value={corrOut}
              onChange={(e) => setCorrOut(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setCorrectTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={savingCorr} className="bg-blue-600 hover:bg-blue-700">
              Save Correction
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
