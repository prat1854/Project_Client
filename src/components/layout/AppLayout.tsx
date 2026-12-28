import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FolderKanban,
  CheckSquare,
  Users,
  Shield,
  KeyRound,
  LogOut,
  Menu,
  X,
  Layers,
  Clock,
  CalendarOff,
  Building2,
  SlidersHorizontal,
  GitFork,
  UserCircle,
  CalendarClock,
  Sun,
  Moon,
  Waves,
  ChevronDown,
  Settings,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme, type AppTheme } from '../../context/ThemeContext';
import { Avatar } from '../ui/Avatar';
import { Badge } from '../ui/Badge';
import { NotificationBell } from './NotificationBell';
import { ChangePasswordModal } from './ChangePasswordModal';

interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  permissions?: string[];
  section: 'workspace' | 'hrms' | 'administration';
}

const NAV_ITEMS: NavItem[] = [
  {
    to: '/dashboard',
    label: 'Dashboard',
    icon: <LayoutDashboard className="w-4 h-4" />,
    section: 'workspace',
  },
  {
    to: '/hierarchy',
    label: 'Org & Project Bridge',
    icon: <GitFork className="w-4 h-4" />,
    section: 'workspace',
  },
  {
    to: '/projects',
    label: 'Projects',
    icon: <FolderKanban className="w-4 h-4" />,
    permissions: ['PROJECT_VIEW'],
    section: 'workspace',
  },
  {
    to: '/tasks',
    label: 'My Tasks',
    icon: <CheckSquare className="w-4 h-4" />,
    permissions: ['TASK_VIEW'],
    section: 'workspace',
  },
  {
    to: '/profile',
    label: 'My Profile',
    icon: <UserCircle className="w-4 h-4" />,
    section: 'workspace',
  },
  {
    to: '/attendance',
    label: 'Attendance',
    icon: <Clock className="w-4 h-4" />,
    section: 'hrms',
  },
  {
    to: '/shifts',
    label: 'Shifts',
    icon: <CalendarClock className="w-4 h-4" />,
    permissions: ['ATTENDANCE_MANAGE'],
    section: 'hrms',
  },
  {
    to: '/leaves',
    label: 'Leaves',
    icon: <CalendarOff className="w-4 h-4" />,
    section: 'hrms',
  },
  {
    to: '/leave-settings',
    label: 'Leave Settings & Holidays',
    icon: <SlidersHorizontal className="w-4 h-4" />,
    permissions: ['LEAVE_POLICY_MANAGE'],
    section: 'hrms',
  },
  {
    to: '/departments',
    label: 'Departments',
    icon: <Building2 className="w-4 h-4" />,
    permissions: ['DEPARTMENT_MANAGE'],
    section: 'administration',
  },
  {
    to: '/users',
    label: 'Users',
    icon: <Users className="w-4 h-4" />,
    permissions: ['USER_VIEW', 'USER_CREATE'],
    section: 'administration',
  },
  {
    to: '/roles',
    label: 'Roles & Permissions',
    icon: <Shield className="w-4 h-4" />,
    permissions: ['ROLE_VIEW', 'ROLE_CREATE'],
    section: 'administration',
  },
  {
    to: '/permissions',
    label: 'Permission Matrix',
    icon: <KeyRound className="w-4 h-4" />,
    permissions: ['ROLE_VIEW'],
    section: 'administration',
  },
];

export const AppLayout: React.FC = () => {
  const { user, hasPermission, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [pwModalOpen, setPwModalOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileOpen]);

  const allowedNav = NAV_ITEMS.filter(
    (item) => !item.permissions || item.permissions.some((p) => hasPermission(p))
  );
  const workspaceNav = allowedNav.filter((i) => i.section === 'workspace');
  const hrmsNav = allowedNav.filter((i) => i.section === 'hrms');
  const adminNav = allowedNav.filter((i) => i.section === 'administration');

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const renderNavGroup = (title: string, items: NavItem[]) =>
    items.length > 0 && (
      <div>
        <p className="px-2.5 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          {title}
        </p>
        <div className="space-y-0.5">
          {items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`
              }
            >
              {item.icon}
              <span>{item.label}</span>
            </NavLink>
          ))}
        </div>
      </div>
    );

  const SidebarContent = () => (
    <div className="flex h-full flex-col bg-white border-r border-slate-200/90">
      <div className="flex h-14 shrink-0 items-center justify-between px-4 border-b border-slate-200/90 bg-white">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white shadow-xs">
            <Layers className="w-4 h-4" />
          </div>
          <div>
            <span className="text-sm font-bold tracking-tight text-slate-900">SKYBRIDGE EAGLE</span>
            <span className="block text-[10px] font-medium text-blue-600 leading-none">
              PMS &amp; HRMS
            </span>
          </div>
        </div>
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto overscroll-contain scrollbar-thin px-3 py-4 space-y-6">
        {renderNavGroup('Workspace', workspaceNav)}
        {renderNavGroup('Time & Attendance', hrmsNav)}
        {renderNavGroup('Administration', adminNav)}
      </nav>

      {user && (
        <div className="shrink-0 border-t border-slate-200/90 p-3 bg-white">
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              navigate('/profile');
            }}
            className="w-full text-left flex items-center gap-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 p-2.5 border border-slate-200/80 transition-colors cursor-pointer"
          >
            <Avatar name={user.fullName} color="#2563EB" size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-slate-900">{user.fullName}</p>
              <p className="truncate text-[11px] font-medium text-slate-600">@{user.username}</p>
              <div className="flex items-center gap-1.5 mt-1">
                <Badge variant={user.level === 1 ? 'emerald' : 'indigo'} className="text-[10px] px-1.5 py-0">
                  {user.role} · Level {user.level}
                </Badge>
              </div>
            </div>
            <UserCircle className="w-4 h-4 text-slate-400 shrink-0" />
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="h-screen overflow-hidden flex bg-slate-50/80">
      <aside className="hidden lg:flex w-64 shrink-0 h-screen flex-col z-30">
        <SidebarContent />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px] transition-opacity"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-50 w-64 max-w-[80vw] h-screen flex flex-col shadow-2xl">
            <SidebarContent />
          </aside>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
        <header className="shrink-0 z-20 flex h-14 items-center justify-between border-b border-slate-200/90 bg-white/95 backdrop-blur px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500">
              <span>Authority:</span>
              <span className="font-semibold text-slate-800">
                Level {user?.level} ({user?.role})
              </span>
              {user?.department && (
                <>
                  <span>·</span>
                  <span>{user.department.name}</span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Theme Switcher */}
            <div
              className="hidden sm:flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5"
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
                      ? 'bg-white text-blue-600 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.icon}
                  <span className="hidden xl:inline">{t.label}</span>
                </button>
              ))}
            </div>

            <NotificationBell />

            {/* Profile / Account Dropdown */}
            {user && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setAccountMenuOpen((o) => !o)}
                  className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 px-2.5 py-1 text-xs transition-colors cursor-pointer"
                >
                  <Avatar name={user.fullName} color="#2563EB" size="xs" />
                  <span className="hidden md:inline font-semibold text-slate-900">{user.fullName}</span>
                  <span className="hidden lg:inline text-slate-600">@{user.username}</span>
                  <Badge variant={user.level === 1 ? 'emerald' : 'indigo'} className="hidden md:inline-flex text-[10px] px-1.5 py-0">
                    {user.role} · L{user.level}
                  </Badge>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
                </button>

                {accountMenuOpen && (
                  <>
                    <div className="fixed inset-0 z-30" onClick={() => setAccountMenuOpen(false)} />
                    <div className="absolute right-0 z-40 mt-2 w-56 rounded-xl border border-slate-200 bg-white shadow-xl py-1.5 animate-[modal-enter_0.14s_ease-out]">
                      <div className="px-3.5 py-2 border-b border-slate-100">
                        <p className="text-xs font-semibold text-slate-900 truncate">{user.fullName}</p>
                        <p className="text-[11px] text-slate-500 truncate">@{user.username} · {user.email}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          navigate('/profile');
                        }}
                        className="w-full flex items-center gap-2 px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        <UserCircle className="w-3.5 h-3.5 text-blue-600" /> My Profile &amp; Security
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          navigate('/notifications/preferences');
                        }}
                        className="w-full flex items-center gap-2 px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        <Settings className="w-3.5 h-3.5 text-slate-500" /> Notification Preferences
                      </button>
                      <div className="my-1 border-t border-slate-100" />
                      <button
                        type="button"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          handleLogout();
                        }}
                        className="w-full flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" /> Sign Out
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 overflow-y-auto overscroll-contain scrollbar-thin p-4 sm:p-6">
          <div className="max-w-7xl w-full mx-auto">
            <Outlet />
          </div>
        </main>
      </div>

      <ChangePasswordModal open={pwModalOpen} onClose={() => setPwModalOpen(false)} />
    </div>
  );
};
