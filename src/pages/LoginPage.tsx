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
  LayoutGrid,
  Clock,
  GitFork,
  Activity,
  User,
  Lock,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme, type AppTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { API_BASE_URL, ApiError } from '../lib/api';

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

  const features = [
    {
      icon: <GitFork className="w-4 h-4 text-blue-300" />,
      title: '4-Tier Org & Project Bridge',
      desc: 'Super Admin → Admin → Manager → Member live reporting tree.',
      stagger: 'animate-stagger-2',
    },
    {
      icon: <LayoutGrid className="w-4 h-4 text-indigo-300" />,
      title: 'Real-Time Kanban & Milestones',
      desc: 'Instant task tracking, @mentions, and live SSE updates.',
      stagger: 'animate-stagger-3',
    },
    {
      icon: <Clock className="w-4 h-4 text-emerald-300" />,
      title: 'Smart Attendance, Shifts & Leaves',
      desc: 'Automated monthly calendars, shift grace tracking, and team availability.',
      stagger: 'animate-stagger-4',
    },
  ];

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50 relative overflow-hidden">
      {/* Left Showcase Panel */}
      <div className="hidden lg:flex lg:w-[52%] relative flex-col justify-between p-10 xl:p-14 bg-gradient-to-br from-slate-950 via-blue-950 to-indigo-950 animate-aurora text-white overflow-hidden">
        {/* Interactive Grid & Floating Ambient Orbs */}
        <div className="pointer-events-none absolute inset-0 bg-login-grid opacity-40" />
        <div className="pointer-events-none absolute -top-28 -left-24 h-96 w-96 rounded-full bg-blue-500/25 blur-3xl animate-float-slow" />
        <div className="pointer-events-none absolute top-1/2 -right-24 h-80 w-80 rounded-full bg-indigo-500/20 blur-3xl animate-float-slow-delayed" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-72 w-72 rounded-full bg-cyan-500/15 blur-3xl animate-float-slow" />

        {/* Top Brand Badge */}
        <div className="relative z-10 flex items-center justify-between animate-stagger-1">
          <div className="inline-flex items-center gap-2.5 rounded-full border border-white/15 bg-white/10 backdrop-blur-md px-3.5 py-1.5">
            <Sparkles className="w-3.5 h-3.5 text-blue-300" />
            <span className="text-[11px] font-bold tracking-wider uppercase text-blue-100">
              SKYBRIDGE EAGLE · ENTERPRISE PMS &amp; HRMS
            </span>
          </div>
        </div>

        {/* Hero Copy + 3 Floating Glassmorphic Feature Cards */}
        <div className="relative z-10 space-y-7 max-w-lg my-auto py-8">
          <div className="animate-stagger-1">
            <h2 className="text-3xl xl:text-4xl font-extrabold tracking-tight leading-[1.15] bg-gradient-to-r from-white via-blue-100 to-indigo-200 bg-clip-text text-transparent">
              Command every project, team, and shift from one live workspace.
            </h2>
            <p className="mt-3.5 text-sm text-blue-100/80 leading-relaxed">
              Real-time 4-tier hierarchy control, drag-and-drop task execution, and smart attendance &amp; leave workflows built for modern organizations.
            </p>
          </div>

          <div className="space-y-3">
            {features.map((f) => (
              <div
                key={f.title}
                className={`${f.stagger} rounded-2xl border border-white/15 bg-white/8 backdrop-blur-md p-4 flex items-start gap-3.5 transition-all duration-300 hover:-translate-y-0.5 hover:bg-white/12 hover:border-white/25 hover:shadow-lg hover:shadow-blue-950/40`}
              >
                <div className="rounded-xl bg-white/10 border border-white/10 p-2.5 shrink-0">
                  {f.icon}
                </div>
                <div>
                  <p className="text-xs font-bold text-white tracking-wide">{f.title}</p>
                  <p className="text-xs text-blue-100/75 mt-0.5 leading-relaxed">{f.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom Live System Heartbeat Pill */}
        <div className="relative z-10 flex items-center justify-between gap-3 animate-stagger-5">
          <div
            className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium backdrop-blur-md ${
              health === 'up'
                ? 'border-emerald-400/30 bg-emerald-500/15 text-emerald-200'
                : 'border-amber-400/30 bg-amber-500/15 text-amber-200'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                health === 'up' ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400 animate-pulse'
              }`}
            />
            <Activity className="w-3.5 h-3.5" />
            <span>
              {health === 'up'
                ? 'All Systems Operational · Database Connected'
                : health === 'checking'
                ? 'Checking system status...'
                : 'Waking up server...'}
            </span>
          </div>
        </div>
      </div>

      {/* Right Sign-In Panel */}
      <div className="flex-1 flex flex-col justify-between px-4 py-6 sm:px-8 lg:px-12 relative">
        {/* Top Bar: Mobile Compact Banner + Theme Switcher */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex lg:hidden items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white shadow-sm">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <span className="text-sm font-bold text-slate-900 block leading-none">
                SKYBRIDGE EAGLE
              </span>
              <span className="text-[10px] font-medium text-blue-600">PMS &amp; HRMS</span>
            </div>
          </div>

          <div className="ml-auto flex items-center gap-2">
            <div
              className="flex items-center rounded-xl border border-slate-200 bg-white p-0.5 shadow-2xs"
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
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium transition-all cursor-pointer ${
                    theme === t.id
                      ? 'bg-blue-600 text-white shadow-2xs'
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
        <div className="w-full max-w-md mx-auto my-auto py-8">
          <div className="mb-6">
            <div className="lg:hidden mb-3 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-medium text-slate-700">
              <span
                className={`h-2 w-2 rounded-full ${
                  health === 'up' ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500 animate-pulse'
                }`}
              />
              {health === 'up' ? 'All Systems Operational' : 'Waking up server...'}
            </div>

            <div className="animate-stagger-1 flex items-center gap-3 mb-4">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-md animate-pulse-glow transition-transform duration-300 hover:rotate-3 hover:scale-105">
                <Layers className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                  Sign in to your workspace
                </h1>
                <p className="text-xs text-slate-500">
                  Enter your credentials to access SKYBRIDGE EAGLE
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 sm:p-7 shadow-sm">
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="animate-fade-slide-up rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 space-y-1">
                  <p className="font-semibold">{error}</p>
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

              <div className="animate-stagger-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Username or Email
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="username or name@company.com"
                    className="w-full rounded-xl border border-slate-300 pl-10 pr-3.5 py-2.5 text-sm transition-all focus:border-blue-500 focus:outline-none focus:ring-3 focus:ring-blue-500/20"
                    required
                  />
                </div>
                {fieldErrors.username && (
                  <p className="mt-1 text-[11px] text-rose-600">{fieldErrors.username}</p>
                )}
              </div>

              <div className="animate-stagger-3">
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-slate-700">
                    Password
                  </label>
                  <Link
                    to="/forgot-password"
                    className="text-xs font-medium text-blue-600 hover:text-blue-700 hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    maxLength={72}
                    className="w-full rounded-xl border border-slate-300 pl-10 pr-10 py-2.5 text-sm transition-all focus:border-blue-500 focus:outline-none focus:ring-3 focus:ring-blue-500/20"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4 transition-transform duration-150 scale-105" />
                    ) : (
                      <Eye className="w-4 h-4 transition-transform duration-150" />
                    )}
                  </button>
                </div>
                {fieldErrors.password && (
                  <p className="mt-1 text-[11px] text-rose-600">{fieldErrors.password}</p>
                )}
              </div>

              <div className="animate-stagger-4 pt-1">
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-shimmer-sweep w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all active:scale-[0.99] disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Signing in...</span>
                    </>
                  ) : (
                    <>
                      <span>Sign in</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            </form>

            <p className="animate-stagger-5 mt-5 text-center text-xs text-slate-500">
              Accounts are provisioned by your workspace administrator.
            </p>
          </div>
        </div>

        <div className="text-center text-[11px] text-slate-400">
          © {new Date().getFullYear()} SKYBRIDGE EAGLE · Enterprise PMS &amp; HRMS
        </div>
      </div>
    </div>
  );
};
