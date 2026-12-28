import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  MessageSquare,
  Search,
  Send,
  Plus,
  FolderKanban,
  Trash2,
  ExternalLink,
  Users,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import type {
  ChatConversationItem,
  ChatMessageItem,
  PageResult,
  Project,
  UserItem,
} from '../types';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Avatar } from '../components/ui/Avatar';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { Shimmer } from '../components/ui/Shimmer';
import { EmptyState } from '../components/ui/Spinner';

function formatRelative(iso: string): string {
  const d = new Date(iso);
  const diffSec = Math.floor((Date.now() - d.getTime()) / 1000);
  if (diffSec < 60) return 'now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h`;
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function dateBucket(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date(Date.now() - 86400000);
  const key = d.toDateString();
  if (key === today.toDateString()) return 'Today';
  if (key === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

export const ChatPage: React.FC = () => {
  const { user, hasPermission, lastLiveEvent } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [conversations, setConversations] = useState<ChatConversationItem[]>([]);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [loadingConvs, setLoadingConvs] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);

  const [filterTab, setFilterTab] = useState<'ALL' | 'DIRECT' | 'PROJECT'>('ALL');
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);

  // New Chat Modal
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [contacts, setContacts] = useState<Array<{ id: number; fullName: string; username: string; roleName?: string }>>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [contactSearch, setContactSearch] = useState('');

  const bottomRef = useRef<HTMLDivElement>(null);

  const loadConversations = useCallback(async () => {
    try {
      const list = await apiFetch<ChatConversationItem[]>('/chat/conversations');
      setConversations(list);
      setActiveId((prev) => (prev && list.some((c) => c.id === prev) ? prev : list[0]?.id ?? null));
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to load conversations', 'error');
    } finally {
      setLoadingConvs(false);
    }
  }, [showToast]);

  const loadMessages = useCallback(
    async (convId: number, markAsRead = true) => {
      setLoadingMsgs(true);
      try {
        const res = await apiFetch<PageResult<ChatMessageItem>>(
          `/chat/conversations/${convId}/messages?page=0&size=50`
        );
        // Backend returns newest-first; reverse for chronological display
        setMessages([...res.items].reverse());
        if (markAsRead) {
          await apiFetch(`/chat/conversations/${convId}/read`, { method: 'PATCH' }).catch(() => {});
          setConversations((prev) =>
            prev.map((c) => (c.id === convId ? { ...c, unreadCount: 0 } : c))
          );
        }
      } catch (err: unknown) {
        showToast(err instanceof Error ? err.message : 'Failed to load messages', 'error');
      } finally {
        setLoadingMsgs(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  // Handle ?projectId=... or ?conversationId=... deep link
  useEffect(() => {
    const projectIdParam = searchParams.get('projectId');
    const convIdParam = searchParams.get('conversationId');
    if (projectIdParam) {
      const pid = Number(projectIdParam);
      if (pid) {
        apiFetch<ChatConversationItem>(`/chat/projects/${pid}`, { method: 'POST' })
          .then((conv) => {
            setConversations((prev) => {
              const without = prev.filter((c) => c.id !== conv.id);
              return [conv, ...without];
            });
            setActiveId(conv.id);
            setSearchParams({}, { replace: true });
          })
          .catch((err: unknown) => {
            showToast(err instanceof Error ? err.message : 'Unable to open project chat', 'error');
          });
      }
    } else if (convIdParam) {
      const cid = Number(convIdParam);
      if (cid) setActiveId(cid);
    }
  }, [searchParams, setSearchParams, showToast]);

  useEffect(() => {
    if (activeId !== null) {
      loadMessages(activeId, true);
    } else {
      setMessages([]);
    }
  }, [activeId, loadMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, activeId]);

  // Real-time SSE sync
  useEffect(() => {
    if (!lastLiveEvent || lastLiveEvent.resource !== 'CHAT') return;
    loadConversations();
    if (activeId !== null && lastLiveEvent.id === activeId) {
      loadMessages(activeId, true);
    }
  }, [lastLiveEvent, activeId, loadConversations, loadMessages]);

  const openNewChatModal = async () => {
    setNewChatOpen(true);
    setContactSearch('');
    const list: Array<{ id: number; fullName: string; username: string; roleName?: string }> = [];
    if (user?.manager) {
      list.push({
        id: user.manager.id,
        fullName: user.manager.fullName,
        username: user.manager.username,
        roleName: 'Reporting Manager',
      });
    }
    if (hasPermission('USER_VIEW')) {
      const res = await apiFetch<PageResult<UserItem>>('/users?active=true&size=100').catch(() => ({
        items: [] as UserItem[],
      }));
      for (const u of res.items) {
        if (!list.some((x) => x.id === u.id)) {
          list.push({
            id: u.id,
            fullName: u.fullName,
            username: u.username,
            roleName: u.role.name,
          });
        }
      }
    }
    setContacts(list);

    if (hasPermission('PROJECT_VIEW') || hasPermission('PROJECT_VIEW_ALL')) {
      const pRes = await apiFetch<PageResult<Project>>('/projects?archived=false&size=50').catch(() => ({
        items: [] as Project[],
      }));
      setProjects(pRes.items);
    }
  };

  const startDirectChat = async (targetUserId: number) => {
    try {
      const conv = await apiFetch<ChatConversationItem>(`/chat/direct/${targetUserId}`, {
        method: 'POST',
      });
      setConversations((prev) => [conv, ...prev.filter((c) => c.id !== conv.id)]);
      setActiveId(conv.id);
      setNewChatOpen(false);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Unable to start chat', 'error');
    }
  };

  const startProjectChat = async (projectId: number) => {
    try {
      const conv = await apiFetch<ChatConversationItem>(`/chat/projects/${projectId}`, {
        method: 'POST',
      });
      setConversations((prev) => [conv, ...prev.filter((c) => c.id !== conv.id)]);
      setActiveId(conv.id);
      setNewChatOpen(false);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Unable to open project chat', 'error');
    }
  };

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!activeId || !draft.trim() || sending) return;
    const text = draft.trim();
    if (text.length > 2000) {
      showToast('Message cannot exceed 2000 characters', 'error');
      return;
    }

    const tempId = -Date.now();
    const optimistic: ChatMessageItem = {
      id: tempId,
      conversationId: activeId,
      sender: { id: user!.id, fullName: user!.fullName, username: user!.username },
      content: text,
      edited: false,
      deleted: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setDraft('');
    setMessages((prev) => [...prev, optimistic]);
    setSending(true);
    try {
      const saved = await apiFetch<ChatMessageItem>(`/chat/conversations/${activeId}/messages`, {
        method: 'POST',
        body: { content: text },
      });
      setMessages((prev) => prev.map((m) => (m.id === tempId ? saved : m)));
      loadConversations();
    } catch (err: unknown) {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      setDraft(text);
      showToast(err instanceof Error ? err.message : 'Failed to send message', 'error');
    } finally {
      setSending(false);
    }
  };

  const handleDeleteMessage = async (msgId: number) => {
    try {
      await apiFetch(`/chat/messages/${msgId}`, { method: 'DELETE' });
      setMessages((prev) =>
        prev.map((m) => (m.id === msgId ? { ...m, deleted: true, content: null } : m))
      );
      showToast('Message deleted');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to delete message', 'error');
    }
  };

  const activeConv = useMemo(
    () => conversations.find((c) => c.id === activeId) || null,
    [conversations, activeId]
  );

  const filteredConversations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return conversations.filter((c) => {
      if (filterTab !== 'ALL' && c.type !== filterTab) return false;
      if (!q) return true;
      const title =
        c.type === 'PROJECT'
          ? c.project?.name || ''
          : c.otherUser?.fullName || c.otherUser?.username || '';
      return title.toLowerCase().includes(q);
    });
  }, [conversations, filterTab, search]);

  return (
    <div className="h-[calc(100vh-7.5rem)] rounded-xl border border-slate-200/90 bg-white shadow-sm overflow-hidden flex animate-tab-enter">
      {/* Left Pane: Conversations */}
      <div className="w-full sm:w-80 shrink-0 border-r border-slate-200/90 flex flex-col bg-slate-50/40">
        <div className="p-3.5 border-b border-slate-200/90 space-y-2.5 bg-white">
          <div className="flex items-center justify-between">
            <h1 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-blue-600" /> Messages
            </h1>
            <Button size="sm" onClick={openNewChatModal} className="bg-blue-600 hover:bg-blue-700">
              <Plus className="w-3.5 h-3.5" /> New Chat
            </Button>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search conversations..."
              className="w-full rounded-lg border border-slate-300 pl-8 pr-3 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-3 rounded-lg bg-slate-100 p-0.5 text-[11px] font-medium">
            {(['ALL', 'DIRECT', 'PROJECT'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setFilterTab(t)}
                className={`rounded-md py-1 transition-colors cursor-pointer ${
                  filterTab === t ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                }`}
              >
                {t === 'ALL' ? 'All' : t === 'DIRECT' ? 'Direct' : 'Projects'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto scrollbar-thin divide-y divide-slate-100">
          {loadingConvs ? (
            <div className="p-3.5 space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="flex items-center gap-3">
                  <Shimmer className="h-9 w-9 rounded-full shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <Shimmer className="h-3.5 w-2/3" />
                    <Shimmer className="h-2.5 w-4/5" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredConversations.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              No conversations yet. Click <strong>New Chat</strong> to start messaging.
            </div>
          ) : (
            filteredConversations.map((c) => {
              const isSelected = c.id === activeId;
              const title =
                c.type === 'PROJECT'
                  ? c.project?.name || 'Project Chat'
                  : c.otherUser?.fullName || 'Direct Chat';
              const preview = c.lastMessage
                ? c.lastMessage.deleted
                  ? 'Message deleted'
                  : c.lastMessage.content || ''
                : 'No messages yet';
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setActiveId(c.id)}
                  className={`w-full text-left px-3.5 py-3 flex items-start gap-3 transition-colors cursor-pointer ${
                    isSelected ? 'bg-blue-50/80 border-l-2 border-l-blue-600' : 'hover:bg-slate-100/70'
                  }`}
                >
                  {c.type === 'PROJECT' ? (
                    <div className="h-9 w-9 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                      <FolderKanban className="w-4 h-4" />
                    </div>
                  ) : (
                    <Avatar name={title} color="#2563EB" size="md" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900 truncate">{title}</span>
                      <span className="text-[10px] text-slate-400 shrink-0">
                        {formatRelative(c.lastMessage?.createdAt || c.updatedAt)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-0.5">
                      <p className="text-[11px] text-slate-500 truncate">{preview}</p>
                      {c.unreadCount > 0 && (
                        <span className="rounded-full bg-blue-600 px-1.5 py-0 text-[10px] font-bold text-white tabular-nums shrink-0">
                          {c.unreadCount}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Right Pane: Active Chat */}
      <div className="hidden sm:flex flex-1 flex-col min-w-0 bg-white">
        {!activeConv ? (
          <div className="flex-1 flex items-center justify-center p-6">
            <EmptyState
              icon={<MessageSquare className="w-6 h-6" />}
              title="Select or start a conversation"
              description="Choose a colleague or project channel on the left, or click New Chat."
              action={
                <Button size="sm" onClick={openNewChatModal} className="bg-blue-600 hover:bg-blue-700">
                  <Plus className="w-3.5 h-3.5" /> Start New Chat
                </Button>
              }
            />
          </div>
        ) : (
          <>
            {/* Chat Header */}
            <div className="shrink-0 h-14 border-b border-slate-200/90 px-5 flex items-center justify-between">
              <div className="flex items-center gap-3 min-w-0">
                {activeConv.type === 'PROJECT' ? (
                  <div className="h-8 w-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                    <FolderKanban className="w-4 h-4" />
                  </div>
                ) : (
                  <Avatar
                    name={activeConv.otherUser?.fullName || 'User'}
                    color="#2563EB"
                    size="sm"
                  />
                )}
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-bold text-slate-900 truncate">
                      {activeConv.type === 'PROJECT'
                        ? activeConv.project?.name
                        : activeConv.otherUser?.fullName}
                    </h2>
                    <Badge variant={activeConv.type === 'PROJECT' ? 'indigo' : 'neutral'}>
                      {activeConv.type === 'PROJECT' ? (
                        <span className="inline-flex items-center gap-1">
                          <Users className="w-3 h-3" /> {activeConv.participantCount}
                        </span>
                      ) : (
                        `@${activeConv.otherUser?.username}`
                      )}
                    </Badge>
                  </div>
                </div>
              </div>

              {activeConv.type === 'PROJECT' && activeConv.project && (
                <Link
                  to={`/projects/${activeConv.project.id}`}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline shrink-0"
                >
                  Open Project <ExternalLink className="w-3.5 h-3.5" />
                </Link>
              )}
            </div>

            {/* Message Feed */}
            <div className="flex-1 overflow-y-auto scrollbar-thin px-5 py-4 space-y-3 bg-slate-50/50">
              {loadingMsgs ? (
                <div className="space-y-3">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className={`flex ${i % 2 === 0 ? 'justify-end' : 'justify-start'}`}>
                      <Shimmer className="h-12 w-56 rounded-2xl" />
                    </div>
                  ))}
                </div>
              ) : messages.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs text-slate-400">
                  No messages yet. Say hello!
                </div>
              ) : (
                messages.map((m, idx) => {
                  const isMine = m.sender.id === user?.id;
                  const bucket = dateBucket(m.createdAt);
                  const prevBucket = idx > 0 ? dateBucket(messages[idx - 1].createdAt) : null;
                  const showDate = bucket !== prevBucket;

                  return (
                    <React.Fragment key={m.id}>
                      {showDate && (
                        <div className="flex justify-center my-2">
                          <span className="rounded-full bg-slate-200/70 px-3 py-0.5 text-[10px] font-semibold text-slate-600">
                            {bucket}
                          </span>
                        </div>
                      )}

                      <div className={`flex items-end gap-2 ${isMine ? 'justify-end' : 'justify-start'}`}>
                        {!isMine && <Avatar name={m.sender.fullName} color="#64748B" size="xs" />}
                        <div className={`max-w-[72%] group ${isMine ? 'items-end' : 'items-start'} flex flex-col`}>
                          {!isMine && (
                            <span className="text-[10px] font-semibold text-slate-600 mb-0.5 px-1">
                              {m.sender.fullName}
                            </span>
                          )}
                          <div
                            className={`relative rounded-2xl px-3.5 py-2 text-xs leading-relaxed shadow-2xs ${
                              m.deleted
                                ? 'bg-slate-100 text-slate-400 italic border border-slate-200'
                                : isMine
                                ? 'bg-blue-600 text-white rounded-br-sm'
                                : 'bg-white text-slate-800 border border-slate-200/80 rounded-bl-sm'
                            }`}
                          >
                            <p className="whitespace-pre-wrap break-words">
                              {m.deleted ? 'This message was deleted.' : m.content}
                            </p>
                            {isMine && !m.deleted && m.id > 0 && (
                              <button
                                type="button"
                                onClick={() => handleDeleteMessage(m.id)}
                                title="Delete message"
                                className="opacity-0 group-hover:opacity-100 transition-opacity absolute -left-6 top-1/2 -translate-y-1/2 text-slate-400 hover:text-rose-600 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                          <span className="text-[10px] text-slate-400 mt-0.5 px-1">
                            {new Date(m.createdAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                      </div>
                    </React.Fragment>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>

            {/* Composer */}
            <form
              onSubmit={handleSend}
              className="shrink-0 border-t border-slate-200/90 p-3 bg-white flex items-end gap-2"
            >
              <textarea
                rows={1}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                maxLength={2000}
                placeholder="Type a message... (Enter to send, Shift+Enter for newline)"
                className="flex-1 resize-none rounded-xl border border-slate-300 px-3.5 py-2 text-xs focus:border-blue-500 focus:outline-none max-h-28"
              />
              <Button
                type="submit"
                size="sm"
                loading={sending}
                disabled={!draft.trim()}
                className="bg-blue-600 hover:bg-blue-700"
              >
                <Send className="w-3.5 h-3.5" /> Send
              </Button>
            </form>
          </>
        )}
      </div>

      {/* New Chat Modal */}
      <Modal open={newChatOpen} onClose={() => setNewChatOpen(false)} title="Start New Chat" maxWidth="md">
        <div className="space-y-4">
          <input
            type="text"
            value={contactSearch}
            onChange={(e) => setContactSearch(e.target.value)}
            placeholder="Filter colleagues or projects..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
          />

          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Colleagues
            </p>
            <div className="max-h-44 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-lg">
              {contacts
                .filter(
                  (c) =>
                    c.fullName.toLowerCase().includes(contactSearch.toLowerCase()) ||
                    c.username.toLowerCase().includes(contactSearch.toLowerCase())
                )
                .map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => startDirectChat(c.id)}
                    className="w-full flex items-center justify-between px-3 py-2 text-left text-xs hover:bg-slate-50 cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <Avatar name={c.fullName} color="#2563EB" size="xs" />
                      <div>
                        <p className="font-semibold text-slate-900">{c.fullName}</p>
                        <p className="text-[11px] text-slate-500">@{c.username}</p>
                      </div>
                    </div>
                    {c.roleName && <Badge variant="neutral">{c.roleName}</Badge>}
                  </button>
                ))}
              {contacts.length === 0 && (
                <p className="p-3 text-center text-xs text-slate-400">No contacts available.</p>
              )}
            </div>
          </div>

          {projects.length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Project Channels
              </p>
              <div className="max-h-40 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-lg">
                {projects
                  .filter((p) => p.name.toLowerCase().includes(contactSearch.toLowerCase()))
                  .map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => startProjectChat(p.id)}
                      className="w-full flex items-center justify-between px-3 py-2 text-left text-xs hover:bg-slate-50 cursor-pointer"
                    >
                      <span className="font-semibold text-slate-900 flex items-center gap-2">
                        <FolderKanban className="w-3.5 h-3.5 text-indigo-600" />
                        {p.name}
                      </span>
                      <Badge variant="indigo">{p.status}</Badge>
                    </button>
                  ))}
              </div>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
};
