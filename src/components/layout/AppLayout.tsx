import React, { useState } from 'react';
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
  CalendarClock,
  BarChart3,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Avatar } from '../ui/Avatar';
import { Badge } from '../ui/Badge';

interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  module: string;
  action: string;
  section: 'workspace' | 'hrms' | 'administration';
}

const NAV_ITEMS: NavItem[] = [
  {
    to: '/dashboard',
    label: 'Dashboard',
    icon: <LayoutDashboard className="w-4 h-4" />,
    module: 'dashboard',
    action: 'view',
    section: 'workspace',
  },
  {
    to: '/projects',
    label: 'Projects',
    icon: <FolderKanban className="w-4 h-4" />,
    module: 'projects',
    action: 'view',
    section: 'workspace',
  },
  {
    to: '/tasks',
    label: 'Tasks',
    icon: <CheckSquare className="w-4 h-4" />,
    module: 'tasks',
    action: 'view',
    section: 'workspace',
  },
  {
    to: '/attendance',
    label: 'Attendance',
    icon: <Clock className="w-4 h-4" />,
    module: 'attendance',
    action: 'view',
    section: 'hrms',
  },
  {
    to: '/leaves',
    label: 'Leaves & Requests',
    icon: <CalendarOff className="w-4 h-4" />,
    module: 'leaves',
    action: 'view',
    section: 'hrms',
  },
  {
    to: '/shifts',
    label: 'Shifts & Holidays',
    icon: <CalendarClock className="w-4 h-4" />,
    module: 'attendance',
    action: 'assign',
    section: 'hrms',
  },
  {
    to: '/reports',
    label: 'Attendance Reports',
    icon: <BarChart3 className="w-4 h-4" />,
    module: 'attendance',
    action: 'view',
    section: 'hrms',
  },
  {
    to: '/users',
    label: 'Users',
    icon: <Users className="w-4 h-4" />,
    module: 'users',
    action: 'view',
    section: 'administration',
  },
  {
    to: '/roles',
    label: 'Roles',
    icon: <Shield className="w-4 h-4" />,
    module: 'roles',
    action: 'view',
    section: 'administration',
  },
  {
    to: '/permissions',
    label: 'Permissions',
    icon: <KeyRound className="w-4 h-4" />,
    module: 'permissions',
    action: 'view',
    section: 'administration',
  },
];

export const AppLayout: React.FC = () => {
  const { user, hasPermission, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const allowedNav = NAV_ITEMS.filter((item) => hasPermission(item.module, item.action));
  const workspaceNav = allowedNav.filter((i) => i.section === 'workspace');
  const hrmsNav = allowedNav.filter((i) => i.section === 'hrms');
  const adminNav = allowedNav.filter((i) => i.section === 'administration');

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const SidebarContent = () => (
    <div className="flex h-full flex-col bg-white border-r border-slate-200">
      {/* Brand */}
      <div className="flex h-14 items-center justify-between px-4 border-b border-slate-200">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white shadow-xs">
            <Layers className="w-4 h-4" />
          </div>
          <div>
            <span className="text-sm font-bold tracking-tight text-slate-900">SKYBRIDGE EAGLE</span>
            <span className="block text-[10px] font-medium text-blue-600 leading-none">
              HRMS &amp; Projects
            </span>
          </div>
        </div>
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden rounded-lg p-1 text-slate-400 hover:bg-slate-100"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {workspaceNav.length > 0 && (
          <div>
            <p className="px-2.5 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Workspace
            </p>
            <div className="space-y-0.5">
              {workspaceNav.map((item) => (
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
        )}

        {hrmsNav.length > 0 && (
          <div>
            <p className="px-2.5 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Time &amp; Attendance
            </p>
            <div className="space-y-0.5">
              {hrmsNav.map((item) => (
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
        )}

        {adminNav.length > 0 && (
          <div>
            <p className="px-2.5 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Administration
            </p>
            <div className="space-y-0.5">
              {adminNav.map((item) => (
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
        )}

        {hrmsNav.length > 0 && (
          <div>
            <p className="px-2.5 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Time &amp; Attendance
            </p>
            <div className="space-y-0.5">
              {hrmsNav.map((item) => (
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
        )}
      </nav>

      {/* User Footer */}
      {user && (
        <div className="border-t border-slate-200 p-3">
          <div className="flex items-center gap-2.5 rounded-lg bg-slate-50 p-2.5 border border-slate-200/70">
            <Avatar name={user.name} color={user.avatarColor} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-slate-900">{user.name}</p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <Badge variant="indigo" className="text-[10px] px-1.5 py-0">
                  {user.role.name} · L{user.role.level}
                </Badge>
              </div>
            </div>
            <button
              onClick={handleLogout}
              title="Sign out"
              className="rounded-md p-1.5 text-slate-400 hover:bg-white hover:text-rose-600 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 fixed inset-y-0 left-0 z-30">
        <SidebarContent />
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-50 w-64 max-w-[80vw] h-full">
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-60 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-slate-200 bg-white/90 backdrop-blur px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500">
              <span>Authority Level:</span>
              <span className="font-semibold text-slate-800">
                Level {user?.role.level} ({user?.role.name})
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden md:inline text-xs text-slate-500">{user?.email}</span>
            {user && <Avatar name={user.name} color={user.avatarColor} size="sm" />}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
