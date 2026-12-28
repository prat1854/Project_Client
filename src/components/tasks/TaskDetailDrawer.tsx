import React, { useEffect, useMemo, useState } from 'react';
import { X, Pencil, Send, Trash2, Check, Calendar, Flag, User } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import type {
  ActivityEntry,
  PageResult,
  Task,
  TaskComment,
  TaskStatus,
  UserBrief,
} from '../../types';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Badge } from '../ui/Badge';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';

const STATUS_COLUMNS: Array<{ id: TaskStatus; label: string }> = [
  { id: 'TODO', label: 'To Do' },
  { id: 'IN_PROGRESS', label: 'In Progress' },
  { id: 'IN_REVIEW', label: 'In Review' },
  { id: 'DONE', label: 'Done' },
];

interface TaskDetailDrawerProps {
  task: Task | null;
  onClose: () => void;
  archived?: boolean;
  canEditTask?: boolean;
  canChangeStatus?: boolean;
  mentionCandidates: UserBrief[];
  onStatusChange: (taskId: number, status: TaskStatus) => Promise<void>;
  onEditClick?: (task: Task) => void;
}

export const TaskDetailDrawer: React.FC<TaskDetailDrawerProps> = ({
  task,
  onClose,
  archived = false,
  canEditTask = false,
  canChangeStatus = false,
  mentionCandidates,
  onStatusChange,
  onEditClick,
}) => {
  const { user: currentUser, hasPermission } = useAuth();
  const { showToast } = useToast();

  const [comments, setComments] = useState<TaskComment[]>([]);
  const [activity, setActivity] = useState<ActivityEntry[]>([]);
  const [loadingMeta, setLoadingMeta] = useState(false);

  const [commentText, setCommentText] = useState('');
  const [mentionedIds, setMentionedIds] = useState<number[]>([]);
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [posting, setPosting] = useState(false);

  const [editingCommentId, setEditingCommentId] = useState<number | null>(null);
  const [editingText, setEditingText] = useState('');

  useEffect(() => {
    if (!task) return;
    setLoadingMeta(true);
    setCommentText('');
    setMentionedIds([]);
    setMentionQuery(null);
    Promise.all([
      apiFetch<PageResult<TaskComment>>(`/tasks/${task.id}/comments?page=0&size=50`).catch(() => ({
        items: [] as TaskComment[],
      })),
      apiFetch<PageResult<ActivityEntry>>(`/tasks/${task.id}/activity?page=0&size=30`).catch(() => ({
        items: [] as ActivityEntry[],
      })),
    ])
      .then(([cRes, aRes]) => {
        setComments(cRes.items);
        setActivity(aRes.items);
      })
      .finally(() => setLoadingMeta(false));
  }, [task?.id]);

  useEffect(() => {
    if (!task) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [task, onClose]);

  const filteredMentions = useMemo(() => {
    if (mentionQuery === null) return [];
    const q = mentionQuery.toLowerCase();
    return mentionCandidates
      .filter(
        (m) =>
          m.username.toLowerCase().includes(q) || m.fullName.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [mentionQuery, mentionCandidates]);

  if (!task) return null;

  const today = new Date().toISOString().slice(0, 10);
  const isOverdue = Boolean(task.dueDate && task.dueDate < today && task.status !== 'DONE');

  const handleCommentInput = (val: string) => {
    setCommentText(val);
    const match = val.match(/@([a-zA-Z0-9._-]*)$/);
    setMentionQuery(match ? match[1] : null);
  };

  const insertMention = (member: UserBrief) => {
    const replaced = commentText.replace(/@([a-zA-Z0-9._-]*)$/, `@${member.username} `);
    setCommentText(replaced);
    setMentionedIds((prev) => (prev.includes(member.id) ? prev : [...prev, member.id]));
    setMentionQuery(null);
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setPosting(true);
    try {
      const created = await apiFetch<TaskComment>(`/tasks/${task.id}/comments`, {
        method: 'POST',
        body: {
          text: commentText.trim(),
          mentionedUserIds: mentionedIds,
        },
      });
      setComments((prev) => [...prev, created]);
      setCommentText('');
      setMentionedIds([]);
      setMentionQuery(null);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to post comment', 'error');
    } finally {
      setPosting(false);
    }
  };

  const handleSaveCommentEdit = async (commentId: number) => {
    if (!editingText.trim()) return;
    try {
      const updated = await apiFetch<TaskComment>(`/comments/${commentId}`, {
        method: 'PUT',
        body: { text: editingText.trim() },
      });
      setComments((prev) => prev.map((c) => (c.id === commentId ? updated : c)));
      setEditingCommentId(null);
      showToast('Comment updated');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to update comment', 'error');
    }
  };

  const handleDeleteComment = async (commentId: number) => {
    try {
      await apiFetch(`/comments/${commentId}`, { method: 'DELETE' });
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      showToast('Comment deleted');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to delete comment', 'error');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]" onClick={onClose} />
      <aside className="relative z-10 w-full max-w-xl bg-white h-screen shadow-2xl border-l border-slate-200 flex flex-col animate-[modal-enter_0.16s_ease-out]">
        {/* Header */}
        <div className="shrink-0 flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <Badge
                variant={
                  task.priority === 'HIGH' ? 'rose' : task.priority === 'MEDIUM' ? 'sky' : 'neutral'
                }
              >
                {task.priority}
              </Badge>
              {task.milestone && (
                <Badge variant="indigo">
                  <Flag className="w-3 h-3 mr-1 inline" />
                  {task.milestone.name}
                </Badge>
              )}
              {isOverdue && <Badge variant="rose">Overdue</Badge>}
            </div>
            <h2 className="text-base font-bold text-slate-900 leading-snug">{task.title}</h2>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {canEditTask && !archived && onEditClick && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  onClose();
                  onEditClick(task);
                }}
              >
                <Pencil className="w-3.5 h-3.5" /> Edit
              </Button>
            )}
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
              aria-label="Close drawer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto scrollbar-thin px-5 py-4 space-y-5">
          {/* Meta grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="rounded-lg border border-slate-200 p-2.5 bg-slate-50/70">
              <span className="text-slate-500 block mb-1">Status</span>
              {canChangeStatus && !archived ? (
                <select
                  value={task.status}
                  onChange={(e) => onStatusChange(task.id, e.target.value as TaskStatus)}
                  className="w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-medium"
                >
                  {STATUS_COLUMNS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              ) : (
                <Badge variant="indigo">{task.status.replace('_', ' ')}</Badge>
              )}
            </div>
            <div className="rounded-lg border border-slate-200 p-2.5 bg-slate-50/70">
              <span className="text-slate-500 block mb-1">Assignee</span>
              {task.assignee ? (
                <div className="flex items-center gap-1.5 font-medium text-slate-900">
                  <Avatar name={task.assignee.fullName} color="#2563EB" size="xs" />
                  <span className="truncate">{task.assignee.fullName}</span>
                </div>
              ) : (
                <span className="text-slate-400 inline-flex items-center gap-1">
                  <User className="w-3.5 h-3.5" /> Unassigned
                </span>
              )}
            </div>
            <div className="rounded-lg border border-slate-200 p-2.5 bg-slate-50/70">
              <span className="text-slate-500 block mb-1">Due Date</span>
              <span className={`font-mono font-semibold inline-flex items-center gap-1 ${isOverdue ? 'text-rose-600' : 'text-slate-900'}`}>
                <Calendar className="w-3.5 h-3.5" /> {task.dueDate || '—'}
              </span>
            </div>
          </div>

          {/* Description */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              Description
            </h3>
            <p className="text-sm text-slate-700 bg-slate-50 p-3.5 rounded-xl border border-slate-200/80 whitespace-pre-wrap">
              {task.description || 'No description provided.'}
            </p>
          </div>

          {/* Comments with @mention */}
          <div className="border-t border-slate-200 pt-4 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Comments ({comments.length})
            </h3>

            {loadingMeta ? (
              <p className="text-xs text-slate-400">Loading comments &amp; activity...</p>
            ) : (
              <div className="space-y-2.5">
                {comments.length === 0 ? (
                  <p className="text-xs text-slate-400">No comments yet. Use @username to mention teammates.</p>
                ) : (
                  comments.map((c) => {
                    const isMine = currentUser?.id === c.author.id;
                    return (
                      <div key={c.id} className="rounded-xl bg-slate-50 p-3 text-xs border border-slate-200/70">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900">{c.author.fullName}</span>
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] text-slate-400">
                              {new Date(c.createdAt).toLocaleString()}
                            </span>
                            {isMine && !archived && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingCommentId(c.id);
                                    setEditingText(c.text);
                                  }}
                                  className="text-slate-400 hover:text-blue-600 cursor-pointer"
                                  title="Edit comment"
                                >
                                  <Pencil className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteComment(c.id)}
                                  className="text-slate-400 hover:text-rose-600 cursor-pointer"
                                  title="Delete comment"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>

                        {editingCommentId === c.id ? (
                          <div className="mt-2 flex gap-1.5">
                            <input
                              type="text"
                              value={editingText}
                              onChange={(e) => setEditingText(e.target.value)}
                              className="flex-1 rounded-md border border-slate-300 px-2 py-1 text-xs"
                            />
                            <Button size="sm" onClick={() => handleSaveCommentEdit(c.id)}>
                              <Check className="w-3 h-3" />
                            </Button>
                            <Button size="sm" variant="secondary" onClick={() => setEditingCommentId(null)}>
                              <X className="w-3 h-3" />
                            </Button>
                          </div>
                        ) : (
                          <p className="mt-1 text-slate-700 whitespace-pre-wrap">{c.text}</p>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {hasPermission('TASK_COMMENT') && !archived && (
              <form onSubmit={handlePostComment} className="relative">
                {mentionQuery !== null && filteredMentions.length > 0 && (
                  <div className="absolute bottom-full left-0 mb-1.5 w-64 rounded-xl border border-slate-200 bg-white shadow-xl py-1 z-20">
                    {filteredMentions.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => insertMention(m)}
                        className="w-full flex items-center gap-2 px-3 py-1.5 text-left text-xs hover:bg-blue-50 cursor-pointer"
                      >
                        <Avatar name={m.fullName} color="#2563EB" size="xs" />
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 truncate">{m.fullName}</p>
                          <p className="text-[11px] text-slate-500 truncate">@{m.username}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={commentText}
                    onChange={(e) => handleCommentInput(e.target.value)}
                    placeholder="Write a comment... type @ to mention"
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                  />
                  <Button
                    type="submit"
                    size="sm"
                    loading={posting}
                    disabled={!commentText.trim()}
                    className="bg-blue-600 hover:bg-blue-700"
                  >
                    <Send className="w-3.5 h-3.5" /> Post
                  </Button>
                </div>
              </form>
            )}
          </div>

          {/* Activity */}
          {activity.length > 0 && (
            <div className="border-t border-slate-200 pt-4 space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Task Activity ({activity.length})
              </h3>
              <div className="space-y-1.5 text-[11px] text-slate-600">
                {activity.map((a) => (
                  <div key={a.id} className="flex items-center justify-between gap-2">
                    <span>
                      <strong className="text-slate-800">{a.actor.fullName}</strong>{' '}
                      {a.type.replace(/_/g, ' ').toLowerCase()}
                    </span>
                    <span className="text-slate-400 shrink-0">
                      {new Date(a.createdAt).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};
