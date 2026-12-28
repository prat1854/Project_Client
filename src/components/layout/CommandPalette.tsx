import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  FolderKanban,
  CheckSquare,
  Sun,
  Moon,
  Waves,
  ArrowRight,
  Clock,
  CalendarOff,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import type { PageResult, Project, Task } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';

interface CommandItem {
  id: string;
  group: 'Navigation' | 'Quick Actions' | 'Projects' | 'My Tasks';
  label: string;
  sublabel?: string;
  icon: React.ReactNode;
  onSelect: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  navRoutes: Array<{ to: string; label: string; icon: React.ReactNode }>;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({ open, onClose, navRoutes }) => {
  const { hasPermission } = useAuth();
  const { setTheme } = useTheme();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIdx(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const q = query.trim();
    const timer = setTimeout(() => {
      if (hasPermission('PROJECT_VIEW') || hasPermission('PROJECT_VIEW_ALL')) {
        const pParams = new URLSearchParams({ size: '5', archived: 'false' });
        if (q) pParams.set('search', q);
        apiFetch<PageResult<Project>>(`/projects?${pParams.toString()}`)
          .then((r) => setProjects(r.items))
          .catch(() => setProjects([]));
      }
      if (hasPermission('TASK_VIEW')) {
        const tParams = new URLSearchParams({ size: '5' });
        if (q) tParams.set('search', q);
        apiFetch<PageResult<Task>>(`/tasks/my?${tParams.toString()}`)
          .then((r) => setTasks(r.items))
          .catch(() => setTasks([]));
      }
    }, 150);
    return () => clearTimeout(timer);
  }, [open, query, hasPermission]);

  const items = useMemo<CommandItem[]>(() => {
    const q = query.trim().toLowerCase();
    const list: CommandItem[] = [];

    for (const r of navRoutes) {
      if (!q || r.label.toLowerCase().includes(q) || r.to.toLowerCase().includes(q)) {
        list.push({
          id: `nav-${r.to}`,
          group: 'Navigation',
          label: r.label,
          sublabel: r.to,
          icon: r.icon,
          onSelect: () => {
            navigate(r.to);
            onClose();
          },
        });
      }
    }

    const quickActions: CommandItem[] = [
      {
        id: 'act-checkin',
        group: 'Quick Actions',
        label: 'Check In (Office)',
        sublabel: 'Record today’s attendance',
        icon: <Clock className="w-4 h-4 text-emerald-600" />,
        onSelect: async () => {
          try {
            await apiFetch('/attendance/check-in', { method: 'POST', body: { workMode: 'OFFICE' } });
            showToast('Checked in (Office)');
          } catch (err: unknown) {
            showToast(err instanceof Error ? err.message : 'Check-in failed', 'error');
          }
          onClose();
        },
      },
      {
        id: 'act-leave',
        group: 'Quick Actions',
        label: 'Apply for Leave',
        sublabel: 'Open Leaves page',
        icon: <CalendarOff className="w-4 h-4 text-blue-600" />,
        onSelect: () => {
          navigate('/leaves');
          onClose();
        },
      },
      {
        id: 'theme-light',
        group: 'Quick Actions',
        label: 'Theme: Crisp Light',
        icon: <Sun className="w-4 h-4 text-amber-500" />,
        onSelect: () => {
          setTheme('light');
          onClose();
        },
      },
      {
        id: 'theme-dark',
        group: 'Quick Actions',
        label: 'Theme: Midnight Dark',
        icon: <Moon className="w-4 h-4 text-indigo-500" />,
        onSelect: () => {
          setTheme('dark');
          onClose();
        },
      },
      {
        id: 'theme-ocean',
        group: 'Quick Actions',
        label: 'Theme: Ocean Accent',
        icon: <Waves className="w-4 h-4 text-sky-500" />,
        onSelect: () => {
          setTheme('ocean');
          onClose();
        },
      },
    ];

    for (const qa of quickActions) {
      if (!q || qa.label.toLowerCase().includes(q) || qa.sublabel?.toLowerCase().includes(q)) {
        list.push(qa);
      }
    }

    for (const p of projects) {
      list.push({
        id: `proj-${p.id}`,
        group: 'Projects',
        label: p.name,
        sublabel: `${p.status} · Owner: ${p.owner.fullName}`,
        icon: <FolderKanban className="w-4 h-4 text-blue-600" />,
        onSelect: () => {
          navigate(`/projects/${p.id}`);
          onClose();
        },
      });
    }

    for (const t of tasks) {
      list.push({
        id: `task-${t.id}`,
        group: 'My Tasks',
        label: t.title,
        sublabel: `${t.project.name} · ${t.status.replace('_', ' ')}`,
        icon: <CheckSquare className="w-4 h-4 text-emerald-600" />,
        onSelect: () => {
          navigate(`/projects/${t.project.id}`);
          onClose();
        },
      });
    }

    return list;
  }, [query, navRoutes, projects, tasks, navigate, onClose, setTheme, showToast]);

  useEffect(() => {
    setSelectedIdx(0);
  }, [items.length]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIdx((i) => (items.length ? (i + 1) % items.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIdx((i) => (items.length ? (i - 1 + items.length) % items.length : 0));
      } else if (e.key === 'Enter' && items[selectedIdx]) {
        e.preventDefault();
        items[selectedIdx].onSelect();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, items, selectedIdx, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4">
      <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]" onClick={onClose} />
      <div className="relative z-10 w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden animate-[modal-enter_0.14s_ease-out]">
        <div className="flex items-center gap-2.5 border-b border-slate-200 px-4 py-3">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search pages, projects, tasks, or quick actions..."
            className="flex-1 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          <kbd className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-mono text-slate-500">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto scrollbar-thin divide-y divide-slate-100">
          {items.length === 0 ? (
            <p className="p-6 text-center text-xs text-slate-500">No matching results.</p>
          ) : (
            items.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={item.onSelect}
                onMouseEnter={() => setSelectedIdx(idx)}
                className={`w-full flex items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors cursor-pointer ${
                  idx === selectedIdx ? 'bg-blue-50 text-blue-900' : 'hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="shrink-0">{item.icon}</span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate text-slate-900">{item.label}</p>
                    {item.sublabel && (
                      <p className="text-[11px] text-slate-500 truncate">{item.sublabel}</p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                    {item.group}
                  </span>
                  {idx === selectedIdx && <ArrowRight className="w-3.5 h-3.5 text-blue-600" />}
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
