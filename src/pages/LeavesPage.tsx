import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Check, X, Ban, Eye } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type {
  Holiday,
  LeaveBalance,
  LeaveCalendarEntry,
  LeaveDetailResponse,
  LeavePreview,
  LeaveRequestItem,
  PageResult,
} from '../types';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { PageLoader } from '../components/ui/Spinner';

export const LeavesPage: React.FC = () => {
  const { hasPermission, lastLiveEvent } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<'my' | 'team' | 'away'>('my');
  const [balances, setBalances] = useState<LeaveBalance[]>([]);
  const [myLeaves, setMyLeaves] = useState<LeaveRequestItem[]>([]);
  const [teamLeaves, setTeamLeaves] = useState<LeaveRequestItem[]>([]);
  const [awayCalendar, setAwayCalendar] = useState<LeaveCalendarEntry[]>([]);
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [loading, setLoading] = useState(true);

  // Apply modal
  const [applyOpen, setApplyOpen] = useState(false);
  const [leaveTypeId, setLeaveTypeId] = useState<number | ''>('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [halfDay, setHalfDay] = useState<'' | 'FIRST_HALF' | 'SECOND_HALF'>('');
  const [reason, setReason] = useState('');
  const [preview, setPreview] = useState<LeavePreview | null>(null);
  const [previewErr, setPreviewErr] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Detail / Approval modal
  const [detail, setDetail] = useState<LeaveDetailResponse | null>(null);
  const [decisionNote, setDecisionNote] = useState('');
  const [deciding, setDeciding] = useState(false);

  const canApprove = hasPermission('LEAVE_APPROVE');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [balRes, myRes, calRes, holRes] = await Promise.all([
        apiFetch<LeaveBalance[]>('/leave-balances/my'),
        apiFetch<PageResult<LeaveRequestItem>>('/leaves/my?page=0&size=30'),
        apiFetch<LeaveCalendarEntry[]>('/leaves/calendar'),
        apiFetch<PageResult<Holiday>>('/holidays?size=50').catch(() => ({ items: [] as Holiday[] })),
      ]);
      const allowedBalances = balRes.filter((b) => b.allowed);
      setBalances(allowedBalances);
      if (allowedBalances[0] && !leaveTypeId) setLeaveTypeId(allowedBalances[0].leaveType.id);
      setMyLeaves(myRes.items);
      setAwayCalendar(calRes);
      setHolidays(holRes.items);

      if (canApprove) {
        apiFetch<PageResult<LeaveRequestItem>>('/leaves?status=PENDING&page=0&size=30')
          .then((r) => setTeamLeaves(r.items))
          .catch(() => {});
      }
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to load leaves', 'error');
    } finally {
      setLoading(false);
    }
  }, [canApprove, leaveTypeId, showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (
      lastLiveEvent &&
      (lastLiveEvent.type === 'ready' ||
        lastLiveEvent.resource === 'LEAVE' ||
        lastLiveEvent.resource === 'LEAVE_LIMIT')
    ) {
      loadAll();
    }
  }, [lastLiveEvent, loadAll]);

  // Live preview when dates change
  useEffect(() => {
    if (!applyOpen || !leaveTypeId || !startDate || !endDate) {
      setPreview(null);
      setPreviewErr('');
      return;
    }
    apiFetch<LeavePreview>('/leaves/preview', {
      method: 'POST',
      body: {
        leaveTypeId: Number(leaveTypeId),
        startDate,
        endDate,
        halfDay: startDate === endDate && halfDay ? halfDay : null,
      },
    })
      .then((res) => {
        setPreview(res);
        setPreviewErr('');
      })
      .catch((err) => {
        setPreview(null);
        setPreviewErr(err instanceof Error ? err.message : 'Invalid dates');
      });
  }, [applyOpen, leaveTypeId, startDate, endDate, halfDay]);

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leaveTypeId) return;
    setSubmitting(true);
    try {
      await apiFetch('/leaves', {
        method: 'POST',
        body: {
          leaveTypeId: Number(leaveTypeId),
          startDate,
          endDate,
          halfDay: startDate === endDate && halfDay ? halfDay : null,
          reason: reason.trim(),
        },
      });
      showToast('Leave requested');
      setApplyOpen(false);
      setReason('');
      loadAll();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to apply for leave', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async (id: number) => {
    try {
      await apiFetch(`/leaves/${id}/cancel`, { method: 'PATCH' });
      showToast('Leave cancelled');
      loadAll();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to cancel leave', 'error');
    }
  };

  const openDetail = async (id: number) => {
    try {
      const res = await apiFetch<LeaveDetailResponse>(`/leaves/${id}`);
      setDetail(res);
      setDecisionNote('');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to load leave details', 'error');
    }
  };

  const handleDecide = async (action: 'approve' | 'reject') => {
    if (!detail) return;
    if (action === 'reject' && !decisionNote.trim()) {
      showToast('A note is required when rejecting leave', 'error');
      return;
    }
    setDeciding(true);
    try {
      await apiFetch(`/leaves/${detail.leave.id}/${action}`, {
        method: 'PATCH',
        body: decisionNote.trim() ? { note: decisionNote.trim() } : {},
      });
      showToast(`Leave ${action === 'approve' ? 'approved' : 'rejected'}`);
      setDetail(null);
      loadAll();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Decision failed', 'error');
    } finally {
      setDeciding(false);
    }
  };

  if (loading) return <PageLoader label="Loading leave data..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Leave Management</h1>
          <p className="text-sm text-slate-500">View balances, apply for leave, and review team requests.</p>
        </div>
        <Button onClick={() => setApplyOpen(true)} className="bg-blue-600 hover:bg-blue-700">
          <Plus className="w-4 h-4" /> Apply Leave
        </Button>
      </div>

      {/* Balances */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        {balances.map((b) => (
          <div key={b.leaveType.id} className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-medium text-slate-500">{b.leaveType.name}</p>
            <p className="mt-1 text-2xl font-bold text-blue-700">
              {b.remaining === null ? '∞' : b.remaining}
            </p>
            <p className="text-[11px] text-slate-400">
              Used: {b.used} · Pending: {b.pending}
            </p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 rounded-lg bg-white border border-slate-200 p-1 w-fit">
        <button
          onClick={() => setTab('my')}
          className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
            tab === 'my' ? 'bg-blue-600 text-white' : 'text-slate-600'
          }`}
        >
          My Leaves ({myLeaves.length})
        </button>
        {canApprove && (
          <button
            onClick={() => setTab('team')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
              tab === 'team' ? 'bg-blue-600 text-white' : 'text-slate-600'
            }`}
          >
            Team Pending ({teamLeaves.length})
          </button>
        )}
        <button
          onClick={() => setTab('away')}
          className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
            tab === 'away' ? 'bg-blue-600 text-white' : 'text-slate-600'
          }`}
        >
          Who Is Away ({awayCalendar.length})
        </button>
      </div>

      {tab === 'my' && (
        <div className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Dates</th>
                  <th className="px-4 py-3">Days</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {myLeaves.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-medium text-slate-900">{l.leaveType.name}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">
                      {l.startDate} → {l.endDate}
                    </td>
                    <td className="px-4 py-3 text-xs">{l.days}d</td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          l.status === 'APPROVED'
                            ? 'emerald'
                            : l.status === 'REJECTED' || l.status === 'CANCELLED'
                            ? 'rose'
                            : 'amber'
                        }
                      >
                        {l.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right space-x-1">
                      <Button size="sm" variant="ghost" onClick={() => openDetail(l.id)}>
                        <Eye className="w-3.5 h-3.5" /> Details
                      </Button>
                      {(l.status === 'PENDING' || l.status === 'APPROVED') && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-rose-600"
                          onClick={() => handleCancel(l.id)}
                        >
                          <Ban className="w-3.5 h-3.5" /> Cancel
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'team' && canApprove && (
        <div className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Dates</th>
                  <th className="px-4 py-3">Days</th>
                  <th className="px-4 py-3 text-right">Review</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {teamLeaves.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-medium text-slate-900">{l.user.fullName}</td>
                    <td className="px-4 py-3 text-xs">{l.leaveType.name}</td>
                    <td className="px-4 py-3 font-mono text-xs">
                      {l.startDate} → {l.endDate}
                    </td>
                    <td className="px-4 py-3 text-xs">{l.days}d</td>
                    <td className="px-4 py-3 text-right">
                      <Button size="sm" variant="secondary" onClick={() => openDetail(l.id)}>
                        Review
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'away' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-100 shadow-2xs">
            <div className="px-5 py-2.5 bg-slate-50 text-xs font-semibold text-slate-700">
              Team Members on Leave
            </div>
            {awayCalendar.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-500">No approved leave this month.</p>
            ) : (
              awayCalendar.map((a, i) => (
                <div key={i} className="px-5 py-3 flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-900">{a.user.fullName}</span>
                  <span className="font-mono text-slate-600">
                    {a.startDate} → {a.endDate} {a.halfDay ? `(${a.halfDay})` : ''}
                  </span>
                </div>
              ))
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-100 shadow-2xs">
            <div className="px-5 py-2.5 bg-slate-50 text-xs font-semibold text-slate-700">
              Company Holidays ({holidays.length})
            </div>
            {holidays.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-500">No holidays configured for this year.</p>
            ) : (
              holidays.map((h) => (
                <div key={h.id} className="px-5 py-3 flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-900">{h.name}</span>
                  <span className="font-mono text-purple-700">{h.date}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Apply Leave Modal */}
      <Modal open={applyOpen} onClose={() => setApplyOpen(false)} title="Apply for Leave">
        <form onSubmit={handleApply} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Leave Type</label>
            <select
              value={leaveTypeId}
              onChange={(e) => setLeaveTypeId(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              required
            >
              {balances.map((b) => (
                <option key={b.leaveType.id} value={b.leaveType.id}>
                  {b.leaveType.name} ({b.remaining === null ? 'Unlimited' : `${b.remaining}d left`})
                </option>
              ))}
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
          {startDate && endDate && startDate === endDate && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Duration</label>
              <select
                value={halfDay}
                onChange={(e) => setHalfDay(e.target.value as typeof halfDay)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="">Whole Day</option>
                <option value="FIRST_HALF">First Half</option>
                <option value="SECOND_HALF">Second Half</option>
              </select>
            </div>
          )}

          {previewErr && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {previewErr}
            </div>
          )}
          {preview && (
            <div className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-800">
              Requesting <strong>{preview.days}</strong> working day(s).
              {preview.balances[0] && preview.balances[0].after !== null && (
                <span> Balance after: {preview.balances[0].after} days.</span>
              )}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Reason</label>
            <textarea
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setApplyOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              loading={submitting}
              disabled={Boolean(previewErr)}
              className="bg-blue-600 hover:bg-blue-700"
            >
              Submit Request
            </Button>
          </div>
        </form>
      </Modal>

      {/* Leave Detail / Review Modal */}
      <Modal
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={`Leave Request — ${detail?.leave.user.fullName || ''}`}
      >
        {detail && (
          <div className="space-y-4 text-xs">
            <div className="rounded-lg bg-slate-50 p-3 border border-slate-200 space-y-1">
              <p>
                <strong>Type:</strong> {detail.leave.leaveType.name} ({detail.leave.days}d)
              </p>
              <p>
                <strong>Dates:</strong> {detail.leave.startDate} → {detail.leave.endDate}
              </p>
              <p>
                <strong>Reason:</strong> {detail.leave.reason}
              </p>
              {detail.leave.decisionNote && (
                <p>
                  <strong>Decision Note:</strong> {detail.leave.decisionNote}
                </p>
              )}
            </div>

            {detail.colleaguesAway.length > 0 && (
              <div>
                <p className="font-semibold text-slate-700 mb-1">Colleagues Away:</p>
                <ul className="list-disc pl-4 text-slate-600">
                  {detail.colleaguesAway.map((c, idx) => (
                    <li key={idx}>
                      {c.user.fullName}: {c.startDate} → {c.endDate} ({c.status})
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {detail.tasksDue.length > 0 && (
              <div>
                <p className="font-semibold text-rose-700 mb-1">Open Tasks Due During Leave:</p>
                <ul className="list-disc pl-4 text-slate-600">
                  {detail.tasksDue.map((t) => (
                    <li key={t.id}>
                      {t.title} (Due {t.dueDate})
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {detail.canDecide && detail.leave.status === 'PENDING' && (
              <div className="border-t border-slate-200 pt-3 space-y-3">
                <textarea
                  rows={2}
                  value={decisionNote}
                  onChange={(e) => setDecisionNote(e.target.value)}
                  placeholder="Decision note (required for rejection)..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
                <div className="flex justify-end gap-2">
                  <Button
                    size="sm"
                    variant="danger"
                    loading={deciding}
                    onClick={() => handleDecide('reject')}
                  >
                    <X className="w-3.5 h-3.5" /> Reject
                  </Button>
                  <Button
                    size="sm"
                    loading={deciding}
                    onClick={() => handleDecide('approve')}
                    className="bg-emerald-600 hover:bg-emerald-700"
                  >
                    <Check className="w-3.5 h-3.5" /> Approve
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};
