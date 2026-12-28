import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Layers,
  ArrowRight,
  Eye,
  EyeOff,
  Sun,
  Moon,
  Waves,
  FolderKanban,
  Clock,
  GitFork,
  Activity,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme, type AppTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { API_BASE_URL, ApiError } from '../lib/api';
import { Button } from '../components/ui/Button';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const { theme, setTheme } = useTheme();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [lockedOut, setLockedOut] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [health, setHealth] = useState<'checking' | 'up' | 'waking'>('checking');

  useEffect(() => {
    let active = true;
    fetch(`${API_BASE_URL}/heartbeat`, { signal: AbortSignal.timeout(12000) })
      .then(async (res) => {
        if (!active) return;
        const json = await res.json().catch(() => null);
        if (res.ok && json?.data?.status === 'UP') {
          setHealth('up');
        } else {
          setHealth('waking');
        }
      })
      .catch(() => {
        if (active) setHealth('waking');
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setFieldErrors({});
    setLockedOut(false);
    if (!username.trim() || !password) {
      setError('Please enter both username/email and password.');
      return;
    }

    setSubmitting(true);
    try {
      await login(username.trim(), password);
      showToast('Welcome back!');
      navigate('/dashboard');
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        if (err.status === 429) setLockedOut(true);
        if (err.errors) setFieldErrors(err.errors);
      }
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50 relative overflow-hidden">
      {/* Left Brand Showcase Panel */}
      <div className="hidden lg:flex lg:w-[52%] relative flex-col justify-between p-10 xl:p-14 bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-950 text-white overflow-hidden">
        {/* Ambient Floating Orbs */}
        <div className="pointer-events-none absolute -top-24 -left-24 h-96 w-96 rounded-full bg-blue-500/20 blur-3xl animate-float-slow" />
        <div className="pointer-events-none absolute bottom-10 -right-20 h-80 w-80 rounded-full bg-indigo-500/20 blur-3xl animate-float-slow-delayed" />

        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-lg shadow-blue-600/30">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <span className="text-base font-bold tracking-tight">SKYBRIDGE EAGLE</span>
              <span className="block text-[11px] font-medium text-blue-300">
                Unified PMS &amp; HRMS
              </span>
            </div>
          </div>

          {/* Live System Status Pill */}
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 backdrop-blur px-3 py-1 text-xs font-medium">
            <span
              className={`h-2 w-2 rounded-full ${
                health === 'up'
                  ? 'bg-emerald-400 animate-pulse'
                  : 'bg-amber-400 animate-pulse'
              }`}
            />
            <Activity className="w-3.5 h-3.5 text-blue-200" />
            <span>
              {health === 'up'
                ? 'System Operational · DB Connected'
                : health === 'checking'
                ? 'Checking system status...'
                : 'Waking up server...'}
            </span>
          </div>
        </div>

        <div className="relative z-10 space-y-6 max-w-lg my-auto py-8">
          <div>
            <h2 className="text-3xl xl:text-4xl font-bold tracking-tight leading-tight">
              Run projects, attendance, and teams in one unified workspace.
            </h2>
            <p className="mt-3 text-sm text-blue-100/80 leading-relaxed">
              Built for multi-tier organizations with strict role-based authority, real-time SSE updates, and seamless operational visibility.
            </p>
          </div>

          <div className="space-y-3">
            {[
              {
                icon: <FolderKanban className="w-4 h-4 text-blue-300" />,
                title: 'Hierarchical Project & Task Control',
                desc: '4-tier RBAC, milestones, drag-and-drop Kanban & live SSE updates.',
              },
              {
                icon: <Clock className="w-4 h-4 text-emerald-300" />,
                title: 'Smart Attendance, Shifts & Leave Management',
                desc: 'Automated monthly sheet sync, shift grace tracking, and team calendars.',
              },
              {
                icon: <GitFork className="w-4 h-4 text-indigo-300" />,
                title: 'Real-Time Organization Bridge',
                desc: 'Instant chain-of-command visibility across Admins, Managers, and Teams.',
              },
            ].map((f) => (
              <div
                key={f.title}
                className="rounded-xl border border-white/10 bg-white/5 backdrop-blur-sm p-3.5 flex items-start gap-3 transition-colors hover:bg-white/10"
              >
                <div className="rounded-lg bg-white/10 p-2 shrink-0">{f.icon}</div>
                <div>
                  <p className="text-xs font-semibold text-white">{f.title}</p>
                  <p className="text-[11px] text-blue-100/75 mt-0.5">{f.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <p className="relative z-10 text-[11px] text-blue-200/60">
          SKYBRIDGE EAGLE Enterprise Workspace · Role-Based Access Control
        </p>
      </div>

      {/* Right Sign-In Panel */}
      <div className="flex-1 flex flex-col justify-between px-4 py-6 sm:px-8 lg:px-12 relative">
        {/* Top bar: Mobile Brand + Theme Switcher */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex lg:hidden items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
              <Layers className="w-4 h-4" />
            </div>
            <span className="text-sm font-bold text-slate-900">SKYBRIDGE EAGLE</span>
          </div>

          <div className="ml-auto flex items-center gap-2">
            <div
              className="flex items-center rounded-lg border border-slate-200 bg-white p-0.5 shadow-2xs"
              role="group"
              aria-label="Color theme"
            >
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
                  title={`${t.label} theme`}
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                    theme === t.id
                      ? 'bg-blue-50 text-blue-600'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.icon}
                  <span className="hidden sm:inline">{t.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Center Sign-In Card */}
        <div className="w-full max-w-md mx-auto my-auto py-8 animate-fade-slide-up">
          <div className="mb-6">
            <div className="lg:hidden mb-3 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600">
              <span
                className={`h-2 w-2 rounded-full ${
                  health === 'up' ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500 animate-pulse'
                }`}
              />
              {health === 'up' ? 'System Operational' : 'Connecting to server...'}
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Welcome back
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Sign in with your workspace username or email to continue.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 sm:p-7 shadow-sm">
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 space-y-1">
                  <p className="font-medium">{error}</p>
                  {lockedOut && (
                    <p>
                      <Link to="/forgot-password" className="font-semibold underline">
                        Reset your password via Forgot Password
                      </Link>{' '}
                      or contact an administrator to unlock your account.
                    </p>
                  )}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Username or Email
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="username or name@company.com"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm transition-shadow focus:border-blue-500 focus:outline-none focus:ring-3 focus:ring-blue-500/15"
                  required
                />
                {fieldErrors.username && (
                  <p className="mt-1 text-[11px] text-rose-600">{fieldErrors.username}</p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-slate-700">
                    Password
                  </label>
                  <Link
                    to="/forgot-password"
                    className="text-xs font-medium text-blue-600 hover:text-blue-700"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    maxLength={72}
                    className="w-full rounded-xl border border-slate-300 pl-3.5 pr-10 py-2.5 text-sm transition-shadow focus:border-blue-500 focus:outline-none focus:ring-3 focus:ring-blue-500/15"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {fieldErrors.password && (
                  <p className="mt-1 text-[11px] text-rose-600">{fieldErrors.password}</p>
                )}
              </div>

              <Button
                type="submit"
                loading={submitting}
                className="w-full bg-blue-600 hover:bg-blue-700 py-2.5 rounded-xl"
              >
                <span>Sign in</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
            </form>

            <p className="mt-5 text-center text-xs text-slate-500">
              Accounts are provisioned by your workspace administrator.
            </p>
          </div>
        </div>

        <div className="text-center text-[11px] text-slate-400">
          © {new Date().getFullYear()} SKYBRIDGE EAGLE
        </div>
      </div>
    </div>
  );
};
