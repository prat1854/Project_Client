import React, { useCallback, useEffect, useState } from 'react';
import { Bell, Mail, Save, AlertCircle } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { ChannelPreferenceItem, NotificationPreferencesResponse } from '../types';
import { useToast } from '../context/ToastContext';
import { Button } from '../components/ui/Button';
import { PageLoader } from '../components/ui/Spinner';
import { ToggleSwitch } from '../components/ui/ToggleSwitch';

const TYPE_LABELS: Record<string, string> = {
  TASK_ASSIGNED: 'Task Assigned',
  TASK_STATUS_CHANGED: 'Task Status Changed',
  COMMENT_ADDED: 'New Task Comment',
  LEAVE_REQUESTED: 'Leave Requested',
  LEAVE_APPROVED: 'Leave Approved',
  LEAVE_REJECTED: 'Leave Rejected',
  LEAVE_CANCELLED: 'Leave Cancelled',
  ATTENDANCE_CORRECTION_REQUESTED: 'Attendance Correction Requested',
  ATTENDANCE_CORRECTION_DECIDED: 'Attendance Correction Decided',
  TASK_OVERDUE: 'Task Overdue',
  TEAM_TASK_OVERDUE: 'Team Task Overdue',
};

export const NotificationPreferencesPage: React.FC = () => {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [emailAvailable, setEmailAvailable] = useState(true);
  const [taskReminderDays, setTaskReminderDays] = useState<number>(3);
  const [prefs, setPrefs] = useState<ChannelPreferenceItem[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<NotificationPreferencesResponse>('/notifications/preferences');
      setEmailAvailable(res.emailAvailable);
      if (typeof res.taskReminderDays === 'number') setTaskReminderDays(res.taskReminderDays);
      setPrefs(res.preferences);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to load preferences', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const toggle = (type: string, field: 'inApp' | 'email') => {
    setPrefs((prev) =>
      prev.map((p) => (p.type === type ? { ...p, [field]: !p[field] } : p))
    );
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await apiFetch<NotificationPreferencesResponse>('/notifications/preferences', {
        method: 'PUT',
        body: {
          taskReminderDays: Math.min(30, Math.max(0, Number(taskReminderDays) || 0)),
          preferences: prefs,
        },
      });
      setEmailAvailable(res.emailAvailable);
      if (typeof res.taskReminderDays === 'number') setTaskReminderDays(res.taskReminderDays);
      setPrefs(res.preferences);
      showToast('Notification preferences saved');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to save preferences', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <PageLoader label="Loading notification preferences..." />;

  return (
    <div className="space-y-5 max-w-3xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Notification Preferences
          </h1>
          <p className="text-sm text-slate-500">
            Choose how you receive updates across in-app alerts and email.
          </p>
        </div>
        <Button onClick={handleSave} loading={saving} className="bg-blue-600 hover:bg-blue-700">
          <Save className="w-4 h-4" /> Save Preferences
        </Button>
      </div>

      {!emailAvailable && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-800 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
          <span>
            Email delivery is currently not configured on this server (<code className="font-mono">emailAvailable: false</code>). Your email toggles are saved for when SMTP is enabled.
          </span>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-slate-900">Task Due Reminder Lead Time</p>
          <p className="text-xs text-slate-500">
            Receive reminders this many days before a task is due (0–30 days).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="number"
            min={0}
            max={30}
            value={taskReminderDays}
            onChange={(e) => setTaskReminderDays(Number(e.target.value))}
            className="w-20 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-mono text-center"
          />
          <span className="text-xs text-slate-500">days</span>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-4 py-3">Notification Type</th>
              <th className="px-4 py-3 text-center">
                <span className="inline-flex items-center gap-1">
                  <Bell className="w-3.5 h-3.5" /> In-App
                </span>
              </th>
              <th className="px-4 py-3 text-center">
                <span className="inline-flex items-center gap-1">
                  <Mail className="w-3.5 h-3.5" /> Email
                  {!emailAvailable && (
                    <span className="ml-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium normal-case text-amber-700">
                      Unavailable
                    </span>
                  )}
                </span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {prefs.map((p) => (
              <tr key={p.type} className="hover:bg-slate-50/70">
                <td className="px-4 py-3">
                  <p className="font-medium text-slate-900">
                    {TYPE_LABELS[p.type] || p.type.replace(/_/g, ' ')}
                  </p>
                  <p className="text-[11px] font-mono text-slate-400">{p.type}</p>
                </td>
                <td className="px-4 py-3 text-center">
                  <div className="flex justify-center">
                    <ToggleSwitch
                      checked={p.inApp}
                      onChange={() => toggle(p.type, 'inApp')}
                      label={`${p.type} In-App`}
                      size="sm"
                    />
                  </div>
                </td>
                <td className="px-4 py-3 text-center">
                  <div className="flex justify-center">
                    <ToggleSwitch
                      checked={p.email}
                      onChange={() => toggle(p.type, 'email')}
                      label={`${p.type} Email`}
                      size="sm"
                    />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
