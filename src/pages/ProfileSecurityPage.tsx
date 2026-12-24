import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Key, Mail, ShieldCheck, Send } from 'lucide-react';
import { apiFetch, ApiError, clearTokens } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Avatar } from '../components/ui/Avatar';

const PASSWORD_REGEX = /^(?=.*[A-Za-z])(?=.*\d).{8,72}$/;

export const ProfileSecurityPage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  // Super Admin Email Update
  const [emailCurrentPw, setEmailCurrentPw] = useState('');
  const [newEmail, setNewEmail] = useState(user?.email || '');
  const [emailErr, setEmailErr] = useState('');
  const [savingEmail, setSavingEmail] = useState(false);

  // Change Own Password (2-step with optional OTP)
  const [otpSent, setOtpSent] = useState(false);
  const [otpNotice, setOtpNotice] = useState('');
  const [sendingOtp, setSendingOtp] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwErr, setPwErr] = useState('');
  const [savingPw, setSavingPw] = useState(false);

  if (!user) return null;

  const handleUpdateAdminEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailErr('');
    setSavingEmail(true);
    try {
      await apiFetch('/users/me/email', {
        method: 'PATCH',
        body: { currentPassword: emailCurrentPw, email: newEmail.trim() },
      });
      await refreshUser();
      setEmailCurrentPw('');
      showToast('Administrator email updated');
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 404) {
        setEmailErr(
          'PATCH /api/v1/users/me/email is not available on this backend build. Update app.super-admin.email in application.properties before deployment.'
        );
      } else {
        setEmailErr(err instanceof Error ? err.message : 'Failed to update email');
      }
    } finally {
      setSavingEmail(false);
    }
  };

  const handleSendOtp = async () => {
    setSendingOtp(true);
    setOtpNotice('');
    try {
      await apiFetch('/users/me/password/otp', { method: 'POST' });
      setOtpSent(true);
      setOtpNotice('A 6-digit OTP has been sent to your email.');
      showToast('OTP sent to your email');
    } catch (err: unknown) {
      if (err instanceof ApiError && (err.status === 404 || err.status === 503)) {
        setOtpNotice(
          'Email OTP service is not configured on this server; you can submit your password change without an OTP.'
        );
      } else {
        showToast(err instanceof Error ? err.message : 'Failed to send OTP', 'error');
      }
    } finally {
      setSendingOtp(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwErr('');
    if (!PASSWORD_REGEX.test(newPassword)) {
      setPwErr('New password must be 8–72 characters with at least one letter and one number.');
      return;
    }
    setSavingPw(true);
    try {
      await apiFetch('/users/me/password', {
        method: 'PATCH',
        body: {
          currentPassword,
          newPassword,
          ...(otp.trim() ? { otp: otp.trim() } : {}),
        },
      });
      clearTokens();
      showToast('Password changed. Please log in again.');
      navigate('/login');
    } catch (err: unknown) {
      if (err instanceof ApiError && err.errors) {
        setPwErr(Object.values(err.errors).join(' '));
      } else {
        setPwErr(err instanceof Error ? err.message : 'Failed to change password');
      }
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">
          Profile &amp; Account Security
        </h1>
        <p className="text-sm text-slate-500">
          Review your authority identity and update credentials before production deployment.
        </p>
      </div>

      {/* Identity Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <Avatar name={user.fullName} color="#2563EB" size="lg" />
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-slate-900">{user.fullName}</h2>
              <Badge variant={user.level === 1 ? 'emerald' : 'indigo'}>
                {user.role} · Level {user.level}
              </Badge>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              @{user.username} · {user.email}
            </p>
          </div>
        </div>
        <div className="text-xs text-slate-500">
          {user.department && <p>Department: {user.department.name}</p>}
          {user.manager && <p>Manager: {user.manager.fullName}</p>}
        </div>
      </div>

      {/* Super Admin Email Update (Level 1 Only) */}
      {user.level === 1 && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
          <div className="flex items-center gap-2">
            <Mail className="w-4 h-4 text-blue-600" />
            <h3 className="text-sm font-semibold text-slate-900">Update Administrator Email</h3>
            <Badge variant="emerald">Super Admin Only (L1)</Badge>
          </div>
          {emailErr && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              {emailErr}
            </div>
          )}
          <form onSubmit={handleUpdateAdminEmail} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">New Email</label>
              <input
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Current Password
              </label>
              <input
                type="password"
                value={emailCurrentPw}
                onChange={(e) => setEmailCurrentPw(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                required
              />
            </div>
            <div className="sm:col-span-2 flex justify-end">
              <Button type="submit" loading={savingEmail} className="bg-blue-600 hover:bg-blue-700">
                <ShieldCheck className="w-4 h-4" /> Update Administrator Email
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Change Own Password (All Users) */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Key className="w-4 h-4 text-blue-600" />
            <h3 className="text-sm font-semibold text-slate-900">Change My Password</h3>
          </div>
          <Button type="button" variant="secondary" size="sm" loading={sendingOtp} onClick={handleSendOtp}>
            <Send className="w-3.5 h-3.5" /> {otpSent ? 'Resend OTP' : 'Send OTP'}
          </Button>
        </div>

        {otpNotice && (
          <div className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-800">
            {otpNotice}
          </div>
        )}
        {pwErr && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {pwErr}
          </div>
        )}

        <form onSubmit={handleChangePassword} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Current Password
              </label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Email OTP (if required)
              </label>
              <input
                type="text"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="6-digit code"
                maxLength={6}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">New Password</label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="8–72 chars, letter + number"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                required
              />
            </div>
          </div>
          <div className="flex justify-end">
            <Button type="submit" loading={savingPw} className="bg-blue-600 hover:bg-blue-700">
              Update Password &amp; Re-login
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
