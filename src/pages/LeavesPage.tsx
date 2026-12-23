import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Check, X, CalendarOff, AlertCircle } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { AttendanceCorrection, LeaveRequest } from '../types';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { EmptyState, PageLoader } from '../components/ui/Spinner';

export const LeavesPage: React.FC = () => {
  const { user, hasPermission } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<'leaves' | 'corrections'>('leaves');
  const [leaveBalance, setLeaveBalance] = useState(18);
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [corrections, setCorrections] = useState<AttendanceCorrection[]>([]);
  const [loading, setLoading] = useState(true);

  // Apply Leave Modal
  const [applyOpen, setApplyOpen] = useState(false);
  const [leaveType, setLeaveType] = useState<'CASUAL' | 'SICK' | 'EARNED' | 'UNPAID'>('CASUAL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const canApplyLeave = hasPermission('leaves', 'create');
  const canReviewLeave = hasPermission('leaves', 'assign');
  const canReviewCorrection = hasPermission('attendance', 'edit');

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [lRes, cRes] = await Promise.all([
        apiFetch<{ leaveBalance: number; leaves: LeaveRequest[] }>('/leaves'),
        apiFetch<{ corrections: AttendanceCorrection[] }>('/attendance/corrections'),
      ]);
      setLeaveBalance(lRes.leaveBalance);
      setLeaves(lRes.leaves);
      setCorrections(cRes.corrections);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to load requests', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const handleApplyLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!startDate || !endDate) {
      setFormError('Start and end dates are required.');
      return;
    }
    if (endDate < startDate) {
      setFormError('End date cannot be earlier than start date.');
      return;
    }
    setSubmitting(true);
    try {
      await apiFetch('/leaves', {
        method: 'POST',
        body: JSON.stringify({ leaveType, startDate, endDate, reason: reason.trim() }),
      });
      showToast('Leave request submitted');
      setApplyOpen(false);
      setReason('');
      fetchAll();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Failed to apply for leave');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReviewLeave = async (id: string, status: 'APPROVED' | 'REJECTED') => {
    try {
      await apiFetch(`/leaves/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      showToast(`Leave request ${status.toLowerCase()}`);
      fetchAll();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Action failed', 'error');
    }
  };

  const handleReviewCorrection = async (id: string, status: 'APPROVED' | 'REJECTED') => {
    try {
      await apiFetch(`/attendance/corrections/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      showToast(`Correction request ${status.toLowerCase()}`);
      fetchAll();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Action failed', 'error');
    }
  };

  if (loading) return <PageLoader label="Loading leaves and correction requests..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Leaves &amp; Attendance Corrections
          </h1>
          <p className="text-sm text-slate-500">
            Manage leave applications, balances, and attendance correction approvals.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-1.5 text-xs">
            <span className="text-blue-600 font-medium">Available Balance: </span>
            <span className="font-bold text-blue-800">{leaveBalance} days</span>
          </div>
          {canApplyLeave && (
            <Button onClick={() => setApplyOpen(true)} className="bg-blue-600 hover:bg-blue-700">
              <Plus className="w-4 h-4" />
              Apply Leave
            </Button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 rounded-lg bg-white border border-slate-200 p-1 w-fit">
        <button
          onClick={() => setTab('leaves')}
          className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
            tab === 'leaves' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Leave Requests ({leaves.length})
        </button>
        <button
          onClick={() => setTab('corrections')}
          className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
            tab === 'corrections' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Attendance Corrections ({corrections.length})
        </button>
      </div>

      {tab === 'leaves' ? (
        leaves.length === 0 ? (
          <EmptyState
            icon={<CalendarOff className="w-6 h-6" />}
            title="No leave requests"
            description="Apply for leave using the button above."
          />
        ) : (
          <div className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Employee</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Dates</th>
                    <th className="px-4 py-3">Days</th>
                    <th className="px-4 py-3">Reason</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {leaves.map((l) => {
                    const canAct =
                      canReviewLeave &&
                      l.status === 'PENDING' &&
                      (l.userId !== user?.id || user?.role.level === 1);
                    return (
                      <tr key={l.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <p className="font-medium text-slate-900">{l.user.name}</p>
                          <p className="text-xs text-slate-500">{l.user.department || 'General'}</p>
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant="indigo">{l.leaveType}</Badge>
                        </td>
                        <td className="px-4 py-3 text-xs font-mono text-slate-700">
                          {l.startDate} → {l.endDate}
                        </td>
                        <td className="px-4 py-3 text-xs font-semibold text-slate-800">{l.days}d</td>
                        <td className="px-4 py-3 text-xs text-slate-600 max-w-xs truncate">{l.reason}</td>
                        <td className="px-4 py-3">
                          <Badge
                            variant={
                              l.status === 'APPROVED'
                                ? 'emerald'
                                : l.status === 'REJECTED'
                                ? 'rose'
                                : 'amber'
                            }
                          >
                            {l.status}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-right">
                          {canAct ? (
                            <div className="inline-flex gap-1">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => handleReviewLeave(l.id, 'APPROVED')}
                                className="text-emerald-600 hover:bg-emerald-50"
                              >
                                <Check className="w-3.5 h-3.5" /> Approve
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => handleReviewLeave(l.id, 'REJECTED')}
                                className="text-rose-600 hover:bg-rose-50"
                              >
                                <X className="w-3.5 h-3.5" /> Reject
                              </Button>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400">
                              {l.reviewer ? `By ${l.reviewer.name}` : '—'}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : corrections.length === 0 ? (
        <EmptyState
          icon={<AlertCircle className="w-6 h-6" />}
          title="No correction requests"
          description="Click any day on your Attendance Calendar to submit a correction request."
        />
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Requested</th>
                  <th className="px-4 py-3">Reason</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {corrections.map((c) => {
                  const canAct =
                    canReviewCorrection &&
                    c.status === 'PENDING' &&
                    (c.userId !== user?.id || user?.role.level === 1);
                  return (
                    <tr key={c.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">{c.user.name}</p>
                        <p className="text-xs text-slate-500">{c.user.department || 'General'}</p>
                      </td>
                      <td className="px-4 py-3 text-xs font-mono text-slate-700">{c.date}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {c.requestedStatus || 'PRESENT'}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 max-w-xs truncate">{c.reason}</td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={
                            c.status === 'APPROVED'
                              ? 'emerald'
                              : c.status === 'REJECTED'
                              ? 'rose'
                              : 'amber'
                          }
                        >
                          {c.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {canAct ? (
                          <div className="inline-flex gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleReviewCorrection(c.id, 'APPROVED')}
                              className="text-emerald-600 hover:bg-emerald-50"
                            >
                              <Check className="w-3.5 h-3.5" /> Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleReviewCorrection(c.id, 'REJECTED')}
                              className="text-rose-600 hover:bg-rose-50"
                            >
                              <X className="w-3.5 h-3.5" /> Reject
                            </Button>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">
                            {c.reviewer ? `By ${c.reviewer.name}` : '—'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Apply Leave Modal */}
      <Modal open={applyOpen} onClose={() => setApplyOpen(false)} title="Apply for Leave">
        <form onSubmit={handleApplyLeave} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Leave Type</label>
            <select
              value={leaveType}
              onChange={(e) => setLeaveType(e.target.value as LeaveRequest['leaveType'])}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="CASUAL">Casual Leave</option>
              <option value="SICK">Sick Leave</option>
              <option value="EARNED">Earned Leave</option>
              <option value="UNPAID">Unpaid Leave</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Start Date</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">End Date</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Reason</label>
            <textarea
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Provide reason for leave (min 5 chars)..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              required
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setApplyOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting} className="bg-blue-600 hover:bg-blue-700">
              Submit Application
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
