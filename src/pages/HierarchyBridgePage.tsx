import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronDown,
  ChevronRight,
  FolderKanban,
  GitFork,
  List,
  Search,
  CheckSquare,
  AlertTriangle,
  Activity,
  ChevronsDownUp,
  ChevronsUpDown,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useHierarchyTree, type HierarchyNode } from '../hooks/useHierarchyTree';
import { Avatar } from '../components/ui/Avatar';
import { Badge } from '../components/ui/Badge';
import { PageLoader, EmptyState } from '../components/ui/Spinner';

const LEVEL_BADGE: Record<number, 'emerald' | 'indigo' | 'sky' | 'neutral'> = {
  1: 'emerald',
  2: 'indigo',
  3: 'sky',
  4: 'neutral',
};

function matchesNodeSelf(node: HierarchyNode, q: string): boolean {
  if (!q) return true;
  const lower = q.toLowerCase();
  if (
    node.fullName.toLowerCase().includes(lower) ||
    node.username.toLowerCase().includes(lower) ||
    node.roleName.toLowerCase().includes(lower) ||
    (node.departmentName && node.departmentName.toLowerCase().includes(lower))
  ) {
    return true;
  }
  if (node.ownedProjects.some((p) => p.name.toLowerCase().includes(lower))) return true;
  if (node.assignedProjects.some((ap) => ap.project.name.toLowerCase().includes(lower))) return true;
  return false;
}

function matchesQuery(node: HierarchyNode, q: string): boolean {
  if (matchesNodeSelf(node, q)) return true;
  return node.children.some((c) => matchesQuery(c, q));
}

const TreeNodeCard: React.FC<{
  node: HierarchyNode;
  query: string;
  depth?: number;
  expandAllSignal?: { expanded: boolean; tick: number };
}> = ({ node, query, depth = 0, expandAllSignal }) => {
  const [expanded, setExpanded] = useState(true);
  const [showDetails, setShowDetails] = useState(false);

  useEffect(() => {
    if (expandAllSignal && expandAllSignal.tick > 0) {
      setExpanded(expandAllSignal.expanded);
    }
  }, [expandAllSignal]);

  const visibleChildren = useMemo(
    () => node.children.filter((c) => matchesQuery(c, query)),
    [node.children, query]
  );

  const totalProjects = node.ownedProjects.length + node.assignedProjects.length;
  const hasDetails = totalProjects > 0 || node.myTasks.length > 0;

  return (
    <div className={depth > 0 ? 'relative pl-6 pt-3 group/branch' : ''}>
      {/* Horizontal & Vertical Bridge Connectors */}
      {depth > 0 && (
        <>
          <span className="absolute left-0 top-0 bottom-0 w-px bg-slate-300 group-hover/branch:bg-blue-400 transition-colors" />
          <span className="absolute left-0 top-8 w-6 h-px bg-slate-300 group-hover/branch:bg-blue-400 transition-colors" />
        </>
      )}

      <div
        className={`rounded-xl border bg-white p-4 shadow-2xs transition-colors ${
          node.isMe
            ? 'border-blue-300 ring-1 ring-blue-100'
            : node.isManagerAnchor
            ? 'border-dashed border-slate-300 bg-slate-50/80'
            : 'border-slate-200'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            {visibleChildren.length > 0 ? (
              <button
                type="button"
                onClick={() => setExpanded((e) => !e)}
                className="mt-1 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                title={expanded ? 'Collapse branch' : 'Expand branch'}
              >
                {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
              </button>
            ) : (
              <span className="w-6 shrink-0" />
            )}

            <Avatar
              name={node.fullName}
              color={node.level === 1 ? '#059669' : node.level === 2 ? '#2563EB' : node.level === 3 ? '#0284C7' : '#64748B'}
              size="md"
            />

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-slate-900">{node.fullName}</span>
                <span className="text-xs text-slate-500">@{node.username}</span>
                <Badge variant={LEVEL_BADGE[node.level] || 'neutral'}>
                  {node.roleName} · L{node.level}
                </Badge>
                {node.isMe && <Badge variant="indigo">You</Badge>}
                {node.departmentName && (
                  <span className="text-[11px] text-slate-500">· {node.departmentName}</span>
                )}
              </div>

              {/* Project & Workload Chips */}
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {node.ownedProjects.map((p) => (
                  <Link
                    key={`own-${p.id}`}
                    to={`/projects/${p.id}`}
                    className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700 hover:bg-blue-100"
                  >
                    <FolderKanban className="w-3 h-3" /> {p.name} (Owner)
                  </Link>
                ))}
                {node.assignedProjects.map(({ project, projectRole }) => (
                  <Link
                    key={`mem-${project.id}`}
                    to={`/projects/${project.id}`}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                  >
                    <FolderKanban className="w-3 h-3 text-slate-400" /> {project.name} ({projectRole})
                  </Link>
                ))}
                {node.workload.total > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                    <CheckSquare className="w-3 h-3" /> {node.workload.open} open
                    {node.workload.overdue > 0 && (
                      <span className="inline-flex items-center gap-0.5 text-rose-700 ml-1">
                        · <AlertTriangle className="w-3 h-3" /> {node.workload.overdue} overdue
                      </span>
                    )}
                  </span>
                )}
              </div>
            </div>
          </div>

          {hasDetails && (
            <button
              type="button"
              onClick={() => setShowDetails((s) => !s)}
              className="self-start sm:self-center rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer shrink-0"
            >
              {showDetails ? 'Hide Details' : `Projects & Tasks (${totalProjects})`}
            </button>
          )}
        </div>

        {/* Expandable Projects & Tasks Drawer */}
        {showDetails && (
          <div className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div>
              <p className="font-semibold text-slate-700 mb-1.5">Linked Projects</p>
              {totalProjects === 0 ? (
                <p className="text-slate-400">No active projects.</p>
              ) : (
                <ul className="space-y-1">
                  {node.ownedProjects.map((p) => (
                    <li key={`d-own-${p.id}`}>
                      <Link to={`/projects/${p.id}`} className="text-blue-600 hover:underline font-medium">
                        {p.name}
                      </Link>{' '}
                      <span className="text-slate-400">— Owner ({p.status})</span>
                    </li>
                  ))}
                  {node.assignedProjects.map(({ project, projectRole }) => (
                    <li key={`d-mem-${project.id}`}>
                      <Link to={`/projects/${project.id}`} className="text-blue-600 hover:underline font-medium">
                        {project.name}
                      </Link>{' '}
                      <span className="text-slate-400">— {projectRole} ({project.status})</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {node.myTasks.length > 0 && (
              <div>
                <p className="font-semibold text-slate-700 mb-1.5">Assigned Tasks ({node.myTasks.length})</p>
                <ul className="space-y-1 max-h-32 overflow-y-auto">
                  {node.myTasks.map((t) => (
                    <li key={t.id} className="flex items-center justify-between gap-2 text-slate-600">
                      <span className="truncate">{t.title}</span>
                      <Badge variant="neutral" className="text-[10px]">
                        {t.status}
                      </Badge>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Recursive Children */}
      {expanded && visibleChildren.length > 0 && (
        <div className="ml-4 border-l-2 border-slate-200 transition-all duration-200">
          {visibleChildren.map((child) => (
            <TreeNodeCard
              key={child.id}
              node={child}
              query={query}
              depth={depth + 1}
              expandAllSignal={expandAllSignal}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export const HierarchyBridgePage: React.FC = () => {
  const { hasPermission } = useAuth();
  const { rootNodes, flatRows, loading, error } = useHierarchyTree();
  const [viewMode, setViewMode] = useState<'tree' | 'table'>('tree');
  const [search, setSearch] = useState('');
  const [showHealth, setShowHealth] = useState(false);
  const [expandAllSignal, setExpandAllSignal] = useState<{ expanded: boolean; tick: number }>({
    expanded: true,
    tick: 0,
  });

  const filteredRoots = useMemo(
    () => rootNodes.filter((n) => matchesQuery(n, search.trim())),
    [rootNodes, search]
  );

  const filteredFlat = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return flatRows;
    return flatRows.filter(
      ({ node, managerName }) =>
        matchesNodeSelf(node, q) || (managerName ? managerName.toLowerCase().includes(q) : false)
    );
  }, [flatRows, search]);

  const healthStats = useMemo(() => {
    const tiers = new Set(flatRows.map((r) => r.node.level));
    const projectIds = new Set<number>();
    for (const { node } of flatRows) {
      node.ownedProjects.forEach((p) => projectIds.add(p.id));
      node.assignedProjects.forEach((ap) => projectIds.add(ap.project.id));
    }
    return {
      totalNodes: flatRows.length,
      tiers: Array.from(tiers).sort((a, b) => a - b),
      linkedProjects: projectIds.size,
      canViewUsers: hasPermission('USER_VIEW'),
      canViewProjects: hasPermission('PROJECT_VIEW') || hasPermission('PROJECT_VIEW_ALL'),
      canViewTasks: hasPermission('TASK_VIEW'),
    };
  }, [flatRows, hasPermission]);

  if (loading) return <PageLoader label="Building organization & project bridge..." />;

  if (error) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Organization &amp; Project Bridge
          </h1>
          <p className="text-sm text-slate-500">
            Live chain of command (Level 1 → Level 4) with owned projects, team roles, and task workload.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {viewMode === 'tree' && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setExpandAllSignal((s) => ({ expanded: true, tick: s.tick + 1 }))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                <ChevronsUpDown className="w-3.5 h-3.5" /> Expand All
              </button>
              <button
                type="button"
                onClick={() => setExpandAllSignal((s) => ({ expanded: false, tick: s.tick + 1 }))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                <ChevronsDownUp className="w-3.5 h-3.5" /> Collapse All
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowHealth((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer ${
              showHealth
                ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Activity className="w-3.5 h-3.5" /> Bridge Health
          </button>

          <div className="flex items-center rounded-lg border border-slate-200 bg-white p-0.5 w-fit">
            <button
              onClick={() => setViewMode('tree')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                viewMode === 'tree' ? 'bg-blue-600 text-white' : 'text-slate-600'
              }`}
            >
              <GitFork className="w-3.5 h-3.5" /> Tree Bridge
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                viewMode === 'table' ? 'bg-blue-600 text-white' : 'text-slate-600'
              }`}
            >
              <List className="w-3.5 h-3.5" /> Table View
            </button>
          </div>
        </div>
      </div>

      {showHealth && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5 text-xs text-slate-700 flex flex-wrap items-center gap-4">
          <span>
            <strong className="text-slate-900">Visible Nodes:</strong> {healthStats.totalNodes}
          </span>
          <span>
            <strong className="text-slate-900">Active Tiers:</strong>{' '}
            {healthStats.tiers.map((t) => `L${t}`).join(' → ') || 'None'}
          </span>
          <span>
            <strong className="text-slate-900">Linked Projects:</strong> {healthStats.linkedProjects}
          </span>
          <span>
            <strong className="text-slate-900">RBAC Scope:</strong>{' '}
            {[
              healthStats.canViewUsers && 'USER_VIEW',
              healthStats.canViewProjects && 'PROJECT_VIEW',
              healthStats.canViewTasks && 'TASK_VIEW',
            ]
              .filter(Boolean)
              .join(', ') || 'Self Only'}
          </span>
        </div>
      )}

      {/* Search */}
      <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by person, role, department, or project..."
            className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>
      </div>

      {viewMode === 'tree' ? (
        filteredRoots.length === 0 ? (
          <EmptyState
            icon={<GitFork className="w-6 h-6" />}
            title="No matching hierarchy nodes"
            description="Try clearing or adjusting your search query."
          />
        ) : (
          <div className="space-y-4">
            {filteredRoots.map((root) => (
              <TreeNodeCard
                key={root.id}
                node={root}
                query={search.trim()}
                expandAllSignal={expandAllSignal}
              />
            ))}
          </div>
        )
      ) : filteredFlat.length === 0 ? (
        <EmptyState
          icon={<GitFork className="w-6 h-6" />}
          title="No matching hierarchy rows"
          description="Try clearing or adjusting your search query."
        />
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Tier / Role</th>
                  <th className="px-4 py-3">Person</th>
                  <th className="px-4 py-3">Reports To</th>
                  <th className="px-4 py-3">Projects</th>
                  <th className="px-4 py-3">Task Workload</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredFlat.map(({ node, managerName }) => (
                  <tr key={node.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <Badge variant={LEVEL_BADGE[node.level] || 'neutral'}>
                        L{node.level} · {node.roleName}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={node.fullName} color="#2563EB" size="sm" />
                        <div>
                          <p className="font-medium text-slate-900">
                            {node.fullName} {node.isMe && <span className="text-blue-600">(You)</span>}
                          </p>
                          <p className="text-xs text-slate-500">@{node.username}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{managerName || '—'}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <div className="flex flex-wrap gap-1">
                        {node.ownedProjects.map((p) => (
                          <Link key={`t-o-${p.id}`} to={`/projects/${p.id}`} className="text-blue-600 hover:underline">
                            {p.name} (Owner)
                          </Link>
                        ))}
                        {node.assignedProjects.map(({ project, projectRole }) => (
                          <Link key={`t-m-${project.id}`} to={`/projects/${project.id}`} className="text-slate-700 hover:underline">
                            {project.name} ({projectRole})
                          </Link>
                        ))}
                        {node.ownedProjects.length + node.assignedProjects.length === 0 && '—'}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {node.workload.total > 0
                        ? `${node.workload.open} open (${node.workload.overdue} overdue)`
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
