import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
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
  Search,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronRight,
  MessageSquare,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useTheme, type AppTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';
import { Avatar } from '../ui/Avatar';
import { Badge } from '../ui/Badge';
import { NotificationBell } from './NotificationBell';
import { ChangePasswordModal } from './ChangePasswordModal';
import { CommandPalette } from './CommandPalette';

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
    to: '/chat',
    label: 'Messages',
    icon: <MessageSquare className="w-4 h-4" />,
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
  const { user, hasPermission, logout, lastLiveEvent } = useAuth();
  const { theme, setTheme } = useTheme();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('skybridge-sidebar-collapsed') === 'true');
  const [cmdOpen, setCmdOpen] = useState(false);
  const [pwModalOpen, setPwModalOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [chatUnread, setChatUnread] = useState(0);
  const lastNotifiedRef = useRef<string>('');

  const loadChatUnread = () => {
    if (!user) return;
    apiFetch<{ count: number }>('/chat/unread-count')
      .then((r) => setChatUnread(r.count))
      .catch(() => {});
  };

  useEffect(() => {
    loadChatUnread();
  }, [user?.id, location.pathname]);

  useEffect(() => {
    localStorage.setItem('skybridge-sidebar-collapsed', String(collapsed));
  }, [collapsed]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!lastLiveEvent || lastLiveEvent.type !== 'change') return;
    const key = `${lastLiveEvent.resource}-${lastLiveEvent.id ?? ''}-${lastLiveEvent.projectId ?? ''}`;
    if (lastNotifiedRef.current === key) return;
    lastNotifiedRef.current = key;

    if (lastLiveEvent.resource === 'TASK' && lastLiveEvent.projectId) {
      showToast('A task was updated in your workspace.', 'info', {
        label: 'View',
        onClick: () => navigate(`/projects/${lastLiveEvent.projectId}`),
      });
    } else if (lastLiveEvent.resource === 'LEAVE') {
      showToast('Leave status updated.', 'info', {
        label: 'View',
        onClick: () => navigate('/leaves'),
      });
    } else if (lastLiveEvent.resource === 'ATTENDANCE_CORRECTION') {
      showToast('Attendance correction updated.', 'info', {
        label: 'View',
        onClick: () => navigate('/attendance'),
      });
    } else if (lastLiveEvent.resource === 'NOTIFICATION') {
      showToast('You have a new notification.', 'info', {
        label: 'View',
        onClick: () => navigate('/notifications/preferences'),
      });
    } else if (lastLiveEvent.resource === 'CHAT') {
      loadChatUnread();
      if (!location.pathname.startsWith('/chat')) {
        showToast('New message received.', 'info', {
          label: 'View',
          onClick: () =>
            navigate(lastLiveEvent.id ? `/chat?conversationId=${lastLiveEvent.id}` : '/chat'),
        });
      }
    }
  }, [lastLiveEvent, navigate, showToast, location.pathname]);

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

  const breadcrumbs = useMemo(() => {
    const segs = location.pathname.split('/').filter(Boolean);
    if (segs.length === 0) return [{ label: 'Workspace', to: '/dashboard' }, { label: 'Dashboard', to: '/dashboard' }];
    const matched = NAV_ITEMS.find((n) => location.pathname === n.to || location.pathname.startsWith(`${n.to}/`));
    const sectionLabel =
      matched?.section === 'hrms'
        ? 'Time & Attendance'
        : matched?.section === 'administration'
        ? 'Administration'
        : 'Workspace';
    const crumbs: Array<{ label: string; to: string }> = [{ label: sectionLabel, to: '/dashboard' }];
    if (matched) {
      crumbs.push({ label: matched.label, to: matched.to });
      if (segs.length > 1 && location.pathname !== matched.to) {
        crumbs.push({ label: `#${segs[segs.length - 1]}`, to: location.pathname });
      }
    } else {
      const label = segs[segs.length - 1].replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
      crumbs.push({ label, to: location.pathname });
    }
    return crumbs;
  }, [location.pathname]);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const renderNavGroup = (title: string, items: NavItem[], isCollapsed = false) =>
    items.length > 0 && (
      <div>
        {!isCollapsed && (
          <p className="px-2.5 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            {title}
          </p>
        )}
        <div className="space-y-0.5">
          {items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              title={isCollapsed ? item.label : undefined}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center ${
                  isCollapsed ? 'justify-center px-2' : 'gap-2.5 px-2.5'
                } rounded-lg py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`
              }
            >
              <span className="shrink-0 relative">
                {item.icon}
                {isCollapsed && item.to === '/chat' && chatUnread > 0 && (
                  <span className="absolute -top-1 -right-1 h-2 w-2 rounded-full bg-blue-600" />
                )}
              </span>
              {!isCollapsed && (
                <span className="flex-1 flex items-center justify-between gap-2 min-w-0">
                  <span className="truncate">{item.label}</span>
                  {item.to === '/chat' && chatUnread > 0 && (
                    <span className="rounded-full bg-blue-600 px-1.5 py-0 text-[10px] font-bold text-white tabular-nums">
                      {chatUnread > 99 ? '99+' : chatUnread}
                    </span>
                  )}
                </span>
              )}
            </NavLink>
          ))}
        </div>
      </div>
    );

  const SidebarContent = ({ isCollapsed = false }: { isCollapsed?: boolean }) => (
    <div className="flex h-full flex-col bg-white border-r border-slate-200/90">
      <div className={`flex h-14 shrink-0 items-center ${isCollapsed ? 'justify-center px-2' : 'justify-between px-4'} border-b border-slate-200/90 bg-white`}>
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white shadow-xs">
            <Layers className="w-4 h-4" />
          </div>
          {!isCollapsed && (
            <div className="min-w-0">
              <span className="text-sm font-bold tracking-tight text-slate-900 block truncate">SKYBRIDGE EAGLE</span>
              <span className="block text-[10px] font-medium text-blue-600 leading-none">
                PMS &amp; HRMS
              </span>
            </div>
          )}
        </div>
        {!isCollapsed && (
          <button
            onClick={() => setCollapsed(true)}
            className="hidden lg:inline-flex rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
            title="Collapse sidebar"
            aria-label="Collapse sidebar"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        )}
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {isCollapsed && (
        <div className="hidden lg:flex justify-center py-2 border-b border-slate-100">
          <button
            onClick={() => setCollapsed(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            title="Expand sidebar"
            aria-label="Expand sidebar"
          >
            <PanelLeftOpen className="w-4 h-4" />
          </button>
        </div>
      )}

      <nav className="flex-1 overflow-y-auto overscroll-contain scrollbar-thin px-2.5 py-4 space-y-6">
        {renderNavGroup('Workspace', workspaceNav, isCollapsed)}
        {renderNavGroup('Time & Attendance', hrmsNav, isCollapsed)}
        {renderNavGroup('Administration', adminNav, isCollapsed)}
      </nav>

      {user && (
        <div className="shrink-0 border-t border-slate-200/90 p-2.5 bg-white">
          <button
            type="button"
            title={isCollapsed ? `${user.fullName} (@${user.username}) — My Profile` : undefined}
            onClick={() => {
              setMobileOpen(false);
              navigate('/profile');
            }}
            className={`w-full text-left flex items-center ${
              isCollapsed ? 'justify-center p-2' : 'gap-2.5 p-2.5'
            } rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200/80 transition-colors cursor-pointer`}
          >
            <Avatar name={user.fullName} color="#2563EB" size="sm" />
            {!isCollapsed && (
              <>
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
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="h-screen overflow-hidden flex bg-slate-50/80">
      <aside
        className={`hidden lg:flex shrink-0 h-screen flex-col z-30 transition-all duration-200 ${
          collapsed ? 'w-16' : 'w-64'
        }`}
      >
        <SidebarContent isCollapsed={collapsed} />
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
        <header className="shrink-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-slate-200/90 bg-white/95 backdrop-blur px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Dynamic Breadcrumbs */}
            <nav className="hidden sm:flex items-center gap-1.5 text-xs text-slate-500 truncate" aria-label="Breadcrumb">
              {breadcrumbs.map((c, idx) => (
                <React.Fragment key={`${c.to}-${idx}`}>
                  {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />}
                  {idx === breadcrumbs.length - 1 ? (
                    <span className="font-semibold text-slate-900 truncate">{c.label}</span>
                  ) : (
                    <Link to={c.to} className="hover:text-slate-800 truncate">
                      {c.label}
                    </Link>
                  )}
                </React.Fragment>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Global Command Palette Trigger */}
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 px-2.5 py-1.5 text-xs text-slate-500 transition-colors cursor-pointer"
            >
              <Search className="w-3.5 h-3.5 text-slate-400" />
              <span className="hidden md:inline">Search or jump to...</span>
              <kbd className="hidden sm:inline rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-mono text-slate-500">
                Ctrl+K
              </kbd>
            </button>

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
      <CommandPalette
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        navRoutes={allowedNav.map((i) => ({ to: i.to, label: i.label, icon: i.icon }))}
      />
    </div>
  );
};
