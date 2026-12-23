import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, Users, CheckSquare } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { Project } from '../types';
import { Badge } from '../components/ui/Badge';
import { Avatar } from '../components/ui/Avatar';
import { PageLoader } from '../components/ui/Spinner';

const STATUS_BADGE: Record<string, 'indigo' | 'emerald' | 'amber' | 'neutral'> = {
  PLANNING: 'indigo',
  ACTIVE: 'emerald',
  ON_HOLD: 'amber',
  COMPLETED: 'neutral',
  TODO: 'neutral',
  IN_PROGRESS: 'indigo',
  IN_REVIEW: 'amber',
  DONE: 'emerald',
};

export const ProjectDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    apiFetch<{ project: Project }>(`/projects/${id}`)
      .then((res) => setProject(res.project))
      .catch((err) => setError(err instanceof Error ? err.message : 'Project not found'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <PageLoader label="Loading project details..." />;
  if (error || !project) {
    return (
      <div className="space-y-3">
        <Link to="/projects" className="inline-flex items-center gap-1 text-xs text-indigo-600">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Projects
        </Link>
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error || 'Project not found'}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/projects"
          className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800 mb-3"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Projects
        </Link>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
              {project.key}
            </span>
            <Badge variant={STATUS_BADGE[project.status] || 'neutral'}>
              {project.status.replace('_', ' ')}
            </Badge>
            {project.isArchived && <Badge variant="rose">Archived</Badge>}
          </div>

          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">{project.name}</h1>
          <p className="mt-1 text-sm text-slate-600">
            {project.description || 'No project description provided.'}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-6 text-xs text-slate-600 pt-4 border-t border-slate-100">
            <div className="flex items-center gap-2">
              <span className="text-slate-400">Owner:</span>
              <Avatar name={project.owner.name} color={project.owner.avatarColor} size="xs" />
              <span className="font-medium text-slate-800">{project.owner.name}</span>
            </div>
            {(project.startDate || project.endDate) && (
              <div className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <span>
                  {project.startDate ? new Date(project.startDate).toLocaleDateString() : 'TBD'} →{' '}
                  {project.endDate ? new Date(project.endDate).toLocaleDateString() : 'TBD'}
                </span>
              </div>
            )}
            <div className="flex items-center gap-2">
              <span className="text-slate-400">Completion:</span>
              <span className="font-semibold text-slate-900">
                {project.progress}% ({project.completedTasks}/{project.totalTasks} tasks)
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Tasks List */}
        <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <div className="flex items-center gap-2">
              <CheckSquare className="w-4 h-4 text-slate-500" />
              <h2 className="text-sm font-semibold text-slate-900">
                Project Tasks ({project.tasks?.length || 0})
              </h2>
            </div>
            <Link to="/tasks" className="text-xs font-medium text-indigo-600 hover:text-indigo-700">
              Manage in Task Board
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {!project.tasks || project.tasks.length === 0 ? (
              <p className="p-6 text-center text-sm text-slate-500">
                No tasks in this project yet.
              </p>
            ) : (
              project.tasks.map((t) => (
                <div key={t.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">{t.title}</p>
                    <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                      <Badge variant={STATUS_BADGE[t.status] || 'neutral'}>
                        {t.status.replace('_', ' ')}
                      </Badge>
                      <span>Priority: {t.priority}</span>
                      <span>·</span>
                      <span>{t.progress}%</span>
                    </div>
                  </div>
                  {t.assignee && (
                    <div className="flex items-center gap-1.5 text-xs text-slate-600 shrink-0">
                      <Avatar name={t.assignee.name} color={t.assignee.avatarColor} size="xs" />
                      <span className="hidden sm:inline">{t.assignee.name}</span>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Team Members */}
        <div className="rounded-xl border border-slate-200 bg-white shadow-2xs h-fit">
          <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-3.5">
            <Users className="w-4 h-4 text-slate-500" />
            <h2 className="text-sm font-semibold text-slate-900">
              Allocated Team ({project.members.length})
            </h2>
          </div>
          <div className="divide-y divide-slate-100">
            {project.members.map((m) => (
              <div key={m.id} className="flex items-center gap-3 px-4 py-3">
                <Avatar name={m.name} color={m.avatarColor} size="sm" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-slate-900">
                    {m.name}
                    {m.id === project.ownerId && (
                      <span className="ml-1.5 text-[10px] font-medium text-indigo-600">
                        Owner
                      </span>
                    )}
                  </p>
                  <p className="truncate text-[11px] text-slate-500">
                    {m.jobTitle || m.role?.name || m.email}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
