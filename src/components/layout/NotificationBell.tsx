import React, { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck, Settings } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { apiFetch } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import type { AppNotification, PageResult } from '../../types';
import { Shimmer } from '../ui/Shimmer';

export const NotificationBell: React.FC = () => {
  const { lastLiveEvent } = useAuth();
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(false);

  const loadUnread = useCallback(async () => {
    try {
      const res = await apiFetch<{ count: number }>('/notifications/unread-count');
      setUnreadCount(res.count);
    } catch {
      // ignore if notifications unavailable
    }
  }, []);

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<PageResult<AppNotification>>('/notifications?page=0&size=15');
      setItems(res.items);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUnread();
  }, [loadUnread]);

  useEffect(() => {
    if (
      lastLiveEvent &&
      (lastLiveEvent.type === 'ready' ||
        lastLiveEvent.resource === 'NOTIFICATION' ||
        lastLiveEvent.resource === 'PROJECT')
    ) {
      loadUnread();
      if (open) loadList();
    }
  }, [lastLiveEvent, open, loadUnread, loadList]);

  const handleToggle = () => {
    const next = !open;
    setOpen(next);
    if (next) loadList();
  };

  const handleMarkRead = async (n: AppNotification) => {
    if (!n.read) {
      await apiFetch(`/notifications/${n.id}/read`, { method: 'PATCH' }).catch(() => {});
      setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
      setUnreadCount((c) => Math.max(0, c - 1));
    }
    setOpen(false);
    if (n.project && n.task) {
      navigate(`/projects/${n.project.id}`);
    } else if (n.leave) {
      navigate('/leaves');
    }
  };

  const handleMarkAllRead = async () => {
    await apiFetch('/notifications/read-all', { method: 'PATCH' }).catch(() => {});
    setItems((prev) => prev.map((x) => ({ ...x, read: true })));
    setUnreadCount(0);
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={handleToggle}
        className="relative rounded-lg p-2 text-slate-600 hover:bg-slate-100 cursor-pointer"
        aria-label="Notifications"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-blue-600 px-1 text-[10px] font-bold text-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-40 mt-2 w-80 sm:w-96 rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5 bg-slate-50">
              <span className="text-xs font-semibold text-slate-800">Notifications</span>
              <div className="flex items-center gap-3">
                {unreadCount > 0 && (
                  <button
                    onClick={handleMarkAllRead}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:text-blue-700 cursor-pointer"
                  >
                    <CheckCheck className="w-3.5 h-3.5" /> Mark all read
                  </button>
                )}
                <button
                  onClick={() => {
                    setOpen(false);
                    navigate('/notifications/preferences');
                  }}
                  title="Notification Preferences"
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  <Settings className="w-3.5 h-3.5" /> Preferences
                </button>
              </div>
            </div>
            <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
              {loading ? (
                <div className="p-4 space-y-3">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="space-y-1.5">
                      <Shimmer className="h-3.5 w-4/5" />
                      <Shimmer className="h-2.5 w-1/3" />
                    </div>
                  ))}
                </div>
              ) : items.length === 0 ? (
                <p className="p-6 text-center text-xs text-slate-400">No notifications yet.</p>
              ) : (
                items.map((n) => (
                  <button
                    key={n.id}
                    onClick={() => handleMarkRead(n)}
                    className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors cursor-pointer ${
                      !n.read ? 'bg-blue-50/40' : ''
                    }`}
                  >
                    <p className="text-xs text-slate-800">
                      <span className="font-semibold">{n.actor.fullName}</span>{' '}
                      {n.type === 'TASK_ASSIGNED' && `assigned you to "${n.task?.title}"`}
                      {n.type === 'COMMENT_ADDED' && `commented on "${n.task?.title}"`}
                      {n.type === 'LEAVE_REQUESTED' && `requested ${n.leave?.leaveType} leave`}
                      {n.type === 'LEAVE_APPROVED' && `approved your ${n.leave?.leaveType} leave`}
                      {n.type === 'LEAVE_REJECTED' && `rejected your ${n.leave?.leaveType} leave`}
                      {n.type === 'LEAVE_CANCELLED' && `cancelled ${n.leave?.leaveType} leave`}
                    </p>
                    <p className="mt-0.5 text-[10px] text-slate-400">
                      {new Date(n.createdAt).toLocaleString()}
                    </p>
                  </button>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
