import React, { useState } from 'react';
import { Calendar, Flag } from 'lucide-react';
import type { Task, TaskStatus } from '../../types';
import { Badge } from '../ui/Badge';
import { Avatar } from '../ui/Avatar';

const COLUMNS: Array<{ id: TaskStatus; label: string; dot: string }> = [
  { id: 'TODO', label: 'To Do', dot: 'bg-slate-400' },
  { id: 'IN_PROGRESS', label: 'In Progress', dot: 'bg-blue-500' },
  { id: 'IN_REVIEW', label: 'In Review', dot: 'bg-indigo-500' },
  { id: 'DONE', label: 'Done', dot: 'bg-emerald-500' },
];

interface TaskKanbanBoardProps {
  tasks: Task[];
  canChangeStatus: (task: Task) => boolean;
  onStatusChange: (taskId: number, status: TaskStatus) => void;
  onCardClick: (task: Task) => void;
  showProjectName?: boolean;
}

export const TaskKanbanBoard: React.FC<TaskKanbanBoardProps> = ({
  tasks,
  canChangeStatus,
  onStatusChange,
  onCardClick,
  showProjectName = false,
}) => {
  const [draggedId, setDraggedId] = useState<number | null>(null);
  const [dragOverCol, setDragOverCol] = useState<TaskStatus | null>(null);
  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 animate-tab-enter">
      {COLUMNS.map((col) => {
        const colTasks = tasks.filter((t) => t.status === col.id);
        const isOver = dragOverCol === col.id;
        return (
          <div
            key={col.id}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOverCol(col.id);
            }}
            onDragLeave={() => setDragOverCol((prev) => (prev === col.id ? null : prev))}
            onDrop={(e) => {
              e.preventDefault();
              setDragOverCol(null);
              if (draggedId !== null) {
                const task = tasks.find((t) => t.id === draggedId);
                if (task && task.status !== col.id && canChangeStatus(task)) {
                  onStatusChange(task.id, col.id);
                }
                setDraggedId(null);
              }
            }}
            className={`rounded-xl border p-3 min-h-[280px] transition-colors ${
              isOver
                ? 'border-blue-400 bg-blue-50/50'
                : 'border-slate-200/80 bg-slate-100/70'
            }`}
          >
            <div className="flex items-center justify-between mb-3 px-1">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
                <span className={`w-2 h-2 rounded-full ${col.dot}`} />
                {col.label}
              </span>
              <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600 tabular-nums border border-slate-200/70">
                {colTasks.length}
              </span>
            </div>

            <div className="space-y-2.5">
              {colTasks.map((t) => {
                const editable = canChangeStatus(t);
                const overdue = Boolean(t.dueDate && t.dueDate < today && t.status !== 'DONE');
                return (
                  <div
                    key={t.id}
                    draggable={editable}
                    onDragStart={() => setDraggedId(t.id)}
                    onDragEnd={() => {
                      setDraggedId(null);
                      setDragOverCol(null);
                    }}
                    onClick={() => onCardClick(t)}
                    className={`rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-2xs hover:shadow-md hover:border-blue-300 transition-all cursor-pointer ${
                      draggedId === t.id ? 'opacity-50' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <Badge
                        variant={
                          t.priority === 'HIGH' ? 'rose' : t.priority === 'MEDIUM' ? 'sky' : 'neutral'
                        }
                      >
                        {t.priority}
                      </Badge>
                      {t.dueDate && (
                        <span
                          className={`inline-flex items-center gap-1 text-[10px] font-mono font-semibold ${
                            overdue ? 'text-rose-600' : 'text-slate-500'
                          }`}
                        >
                          <Calendar className="w-3 h-3" /> {t.dueDate}
                        </span>
                      )}
                    </div>

                    <p className="text-sm font-semibold text-slate-900 leading-snug">{t.title}</p>

                    {showProjectName && (
                      <p className="mt-1 text-[11px] font-medium text-blue-600 truncate">
                        {t.project.name}
                      </p>
                    )}

                    {t.milestone && (
                      <div className="mt-2">
                        <span className="inline-flex items-center gap-1 rounded-md bg-indigo-50 px-2 py-0.5 text-[10px] font-medium text-indigo-700">
                          <Flag className="w-2.5 h-2.5" /> {t.milestone.name}
                        </span>
                      </div>
                    )}

                    <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                      {t.assignee ? (
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-600 min-w-0">
                          <Avatar name={t.assignee.fullName} color="#2563EB" size="xs" />
                          <span className="truncate">{t.assignee.fullName}</span>
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-400">Unassigned</span>
                      )}

                      {editable && (
                        <select
                          value={t.status}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => onStatusChange(t.id, e.target.value as TaskStatus)}
                          aria-label={`Status for ${t.title}`}
                          className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-700"
                        >
                          {COLUMNS.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
};
