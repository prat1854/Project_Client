import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Layers, ArrowLeft, Eye, EyeOff, Sun, Moon, Waves } from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api';
import { useTheme, type AppTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { Button } from '../components/ui/Button';

export const ForgotPasswordPage: React.FC = () => {
  const { showToast } = useToast();
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();

  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [infoMessage, setInfoMessage] = useState('');
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setFieldErrors({});
    setLoading(true);
    try {
      await apiFetch<null>('/auth/forgot-password', {
        method: 'POST',
        body: { email: email.trim() },
      });
      setInfoMessage('If an active account uses this email, a 6-digit OTP is on its way.');
      setStep('reset');
    } catch (err: unknown) {
      if (err instanceof ApiError && err.errors) setFieldErrors(err.errors);
      setError(err instanceof Error ? err.message : 'Failed to request OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setFieldErrors({});
    setLoading(true);
    try {
      await apiFetch<null>('/auth/reset-password', {
        method: 'POST',
        body: {
          email: email.trim(),
          otp: otp.trim(),
          newPassword,
        },
      });
      showToast('Password changed. Please log in.');
      navigate('/login');
    } catch (err: unknown) {
      if (err instanceof ApiError && err.errors) setFieldErrors(err.errors);
      setError(err instanceof Error ? err.message : 'Failed to reset password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 px-4 py-6">
      <div className="flex justify-end max-w-5xl w-full mx-auto">
        <div className="flex items-center rounded-lg border border-slate-200 bg-white p-0.5 shadow-2xs">
          {(
            [
              { id: 'light', label: 'Light', icon: <Sun className="w-3.5 h-3.5" /> },
              { id: 'dark', label: 'Dark', icon: <Moon className="w-3.5 h-3.5" /> },
              { id: 'ocean', label: 'Ocean', icon: <Waves className="w-3.5 h-3.5" /> },
            ] as Array<{ id: AppTheme; label: string; icon: React.ReactNode }>
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTheme(t.id)}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                theme === t.id ? 'bg-blue-50 text-blue-600' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.icon}
              <span className="hidden sm:inline">{t.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="w-full max-w-md mx-auto my-auto space-y-6 animate-fade-slide-up">
        <div className="text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
            <Layers className="w-5 h-5" />
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
            Reset your password
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {step === 'request'
              ? 'Enter your account email to receive a 6-digit OTP'
              : 'Enter the 6-digit OTP from your email and choose a new password'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          {error && (
            <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </div>
          )}

          {infoMessage && step === 'reset' && (
            <div className="mb-4 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-800">
              {infoMessage}
            </div>
          )}

          {step === 'request' ? (
            <form onSubmit={handleRequestOtp} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Account Email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.com"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  required
                />
                {fieldErrors.email && (
                  <p className="mt-1 text-[11px] text-rose-600">{fieldErrors.email}</p>
                )}
              </div>
              <Button type="submit" loading={loading} className="w-full bg-blue-600 hover:bg-blue-700">
                Send OTP
              </Button>
            </form>
          ) : (
            <form onSubmit={handleResetPassword} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  6-Digit OTP
                </label>
                <input
                  type="text"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  placeholder="e.g. 482913"
                  maxLength={6}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-blue-500 focus:outline-none"
                  required
                />
                {fieldErrors.otp && (
                  <p className="mt-1 text-[11px] text-rose-600">{fieldErrors.otp}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  New Password
                </label>
                <div className="relative">
                  <input
                    type={showPw ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="8 to 72 chars, letter + number"
                    className="w-full rounded-lg border border-slate-300 pl-3 pr-9 py-2 text-sm focus:border-blue-500 focus:outline-none"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((s) => !s)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {fieldErrors.newPassword && (
                  <p className="mt-1 text-[11px] text-rose-600">{fieldErrors.newPassword}</p>
                )}
              </div>

              <Button type="submit" loading={loading} className="w-full bg-blue-600 hover:bg-blue-700">
                Update password
              </Button>
            </form>
          )}

          <div className="mt-5 text-center">
            <Link
              to="/login"
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
