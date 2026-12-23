import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, Clock, Building2, UserCheck, History } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { AttendanceDashboardData, AttendanceRecord, Shift } from '../types';
import { Avatar } from '../components/ui/Avatar';
import { Badge } from '../components/ui/Badge';
import { PageLoader } from '../components/ui/Spinner';

interface ProfileResponse {
  employee: {
    id: string;
    name: string;
    email: string;
    employeeCode: string | null;
    department: string | null;
    jobTitle: string | null;
    joiningDate: string | null;
    leaveBalance: number;
    avatarColor: string;
    isActive: boolean;
    role: { id: string; name: string; level: number };
    manager: { id: string; name: string; email: string; jobTitle: string | null } | null;
    shift: Shift | null;
  };
  history: AttendanceRecord[];
}

export const EmployeeAttendanceProfilePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [profile, setProfile] = useState<ProfileResponse | null>(null);
  const [summary, setSummary] = useState<AttendanceDashboardData['summary'] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    const now = new Date();
    const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    Promise.all([
      apiFetch<ProfileResponse>(`/attendance/profile/${id}`),
      apiFetch<AttendanceDashboardData>(`/attendance/dashboard?month=${month}&userId=${id}`),
    ])
      .then(([profRes, dashRes]) => {
        setProfile(profRes);
        setSummary(dashRes.summary);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load profile'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <PageLoader label="Loading employee Time & Attendance profile..." />;

  if (error || !profile) {
    return (
      <div className="space-y-3">
        <Link to="/attendance" className="inline-flex items-center gap-1 text-xs text-blue-600">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Attendance
        </Link>
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error || 'Employee profile not found'}
        </div>
      </div>
    );
  }

  const emp = profile.employee;

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/attendance"
          className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800 mb-3"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Attendance Dashboard
        </Link>

        {/* Employee Header Card */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-2xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <Avatar name={emp.name} color={emp.avatarColor} size="lg" />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl font-bold text-slate-900">{emp.name}</h1>
                  {emp.employeeCode && (
                    <span className="rounded bg-blue-50 px-2 py-0.5 font-mono text-xs font-semibold text-blue-700">
                      {emp.employeeCode}
                    </span>
                  )}
                  <Badge variant={emp.isActive ? 'emerald' : 'rose'}>
                    {emp.isActive ? 'Active' : 'Inactive'}
                  </Badge>
                </div>
                <p className="text-sm text-slate-600 mt-0.5">
                  {emp.jobTitle || emp.role.name} · {emp.email}
                </p>
              </div>
            </div>
            <div className="rounded-lg bg-blue-50 border border-blue-100 px-4 py-2.5 text-center">
              <p className="text-[11px] font-medium text-blue-600">Leave Balance</p>
              <p className="text-xl font-bold text-blue-700">{emp.leaveBalance} days</p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-4 border-t border-slate-100 pt-4 text-xs">
            <div className="flex items-start gap-2">
              <Building2 className="w-4 h-4 text-slate-400 mt-0.5" />
              <div>
                <span className="text-slate-400 block">Department</span>
                <span className="font-semibold text-slate-800">{emp.department || 'General'}</span>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Calendar className="w-4 h-4 text-slate-400 mt-0.5" />
              <div>
                <span className="text-slate-400 block">Joining Date</span>
                <span className="font-semibold text-slate-800">
                  {emp.joiningDate ? new Date(emp.joiningDate).toLocaleDateString() : '—'}
                </span>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <UserCheck className="w-4 h-4 text-slate-400 mt-0.5" />
              <div>
                <span className="text-slate-400 block">Assigned Manager</span>
                <span className="font-semibold text-slate-800">
                  {emp.manager ? emp.manager.name : 'Executive / Self'}
                </span>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Clock className="w-4 h-4 text-slate-400 mt-0.5" />
              <div>
                <span className="text-slate-400 block">Shift Timing</span>
                <span className="font-semibold text-slate-800">
                  {emp.shift ? `${emp.shift.name} (${emp.shift.startTime}–${emp.shift.endTime})` : '09:00–18:00'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Monthly Summary */}
      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3.5">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <span className="text-xs text-slate-500">Attendance %</span>
            <p className="mt-1 text-xl font-bold text-blue-700">{summary.attendancePercentage}%</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <span className="text-xs text-slate-500">Present Days</span>
            <p className="mt-1 text-xl font-bold text-emerald-600">{summary.present}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <span className="text-xs text-slate-500">Absent / Leave</span>
            <p className="mt-1 text-xl font-bold text-rose-600">
              {summary.absent} / {summary.leave}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <span className="text-xs text-slate-500">Total Hours</span>
            <p className="mt-1 text-xl font-bold text-slate-900">
              {(summary.totalWorkingMinutes / 60).toFixed(1)}h
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <span className="text-xs text-slate-500">Late Arrivals</span>
            <p className="mt-1 text-xl font-bold text-orange-600">{summary.lateArrivals}</p>
          </div>
        </div>
      )}

      {/* Attendance History & Audit Trail */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
        <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-3.5">
          <History className="w-4 h-4 text-blue-600" />
          <h2 className="text-sm font-semibold text-slate-900">
            Complete Attendance History ({profile.history.length} records)
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Check In</th>
                <th className="px-4 py-3">Check Out</th>
                <th className="px-4 py-3">Hours</th>
                <th className="px-4 py-3">Late / Early</th>
                <th className="px-4 py-3">Audit History</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {profile.history.map((rec) => (
                <tr key={rec.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-800">
                    {rec.date}
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      variant={
                        rec.status === 'PRESENT'
                          ? 'emerald'
                          : rec.status === 'LATE' || rec.status === 'HALF_DAY'
                          ? 'amber'
                          : rec.status === 'ABSENT'
                          ? 'rose'
                          : 'sky'
                      }
                    >
                      {rec.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">
                    {rec.checkIn
                      ? new Date(rec.checkIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                      : '—'}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">
                    {rec.checkOut
                      ? new Date(rec.checkOut).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                      : '—'}
                  </td>
                  <td className="px-4 py-3 text-xs font-medium text-slate-800">
                    {(rec.workingMinutes / 60).toFixed(1)}h
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {rec.lateMinutes > 0 ? `${rec.lateMinutes}m late` : ''}
                    {rec.lateMinutes > 0 && rec.earlyDepartureMinutes > 0 ? ' · ' : ''}
                    {rec.earlyDepartureMinutes > 0 ? `${rec.earlyDepartureMinutes}m early` : ''}
                    {rec.lateMinutes === 0 && rec.earlyDepartureMinutes === 0 ? 'On Time' : ''}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {rec.auditLogs && rec.auditLogs.length > 0 ? (
                      <span title={rec.auditLogs[0].reason} className="text-blue-600 font-medium">
                        Edited by {rec.auditLogs[0].actor.name}: {rec.auditLogs[0].reason}
                      </span>
                    ) : (
                      'System'
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
