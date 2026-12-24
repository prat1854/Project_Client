import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type {
  PageResult,
  Project,
  ProjectMember,
  ProjectRole,
  ProjectSummary,
  Task,
  UserItem,
} from '../types';

export interface HierarchyNode {
  id: number;
  fullName: string;
  username: string;
  roleName: string;
  level: number;
  departmentName?: string | null;
  isMe?: boolean;
  isManagerAnchor?: boolean;
  ownedProjects: Project[];
  assignedProjects: Array<{ project: Project; projectRole: ProjectRole }>;
  workload: { total: number; open: number; overdue: number };
  myTasks: Task[];
  children: HierarchyNode[];
}

export interface FlatHierarchyRow {
  node: HierarchyNode;
  managerName: string | null;
}

export function useHierarchyTree() {
  const { user, hasPermission, lastLiveEvent } = useAuth();
  const [rootNodes, setRootNodes] = useState<HierarchyNode[]>([]);
  const [flatRows, setFlatRows] = useState<FlatHierarchyRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const canViewUsers = hasPermission('USER_VIEW');
      const canViewProjects =
        hasPermission('PROJECT_VIEW') || hasPermission('PROJECT_VIEW_ALL');
      const canViewTasks = hasPermission('TASK_VIEW');

      const [usersRes, projectsRes, myTasksRes] = await Promise.all([
        canViewUsers
          ? apiFetch<PageResult<UserItem>>('/users?size=100').catch(() => ({
              items: [],
              page: 0,
              size: 100,
              totalItems: 0,
              totalPages: 0,
            }))
          : Promise.resolve({ items: [] as UserItem[], page: 0, size: 100, totalItems: 0, totalPages: 0 }),
        canViewProjects
          ? apiFetch<PageResult<Project>>('/projects?size=100').catch(() => ({
              items: [],
              page: 0,
              size: 100,
              totalItems: 0,
              totalPages: 0,
            }))
          : Promise.resolve({ items: [] as Project[], page: 0, size: 100, totalItems: 0, totalPages: 0 }),
        canViewTasks
          ? apiFetch<PageResult<Task>>('/tasks/my?size=100').catch(() => ({
              items: [],
              page: 0,
              size: 100,
              totalItems: 0,
              totalPages: 0,
            }))
          : Promise.resolve({ items: [] as Task[], page: 0, size: 100, totalItems: 0, totalPages: 0 }),
      ]);

      const activeProjects = projectsRes.items.filter((p) => !p.archived);

      // Fetch members & summaries per active project
      const projectMeta = await Promise.all(
        activeProjects.map(async (project) => {
          const [membersRes, summaryRes] = await Promise.all([
            apiFetch<PageResult<ProjectMember>>(`/projects/${project.id}/members?size=100`)
              .then((r) => r.items)
              .catch(() => [] as ProjectMember[]),
            canViewTasks
              ? apiFetch<ProjectSummary>(`/projects/${project.id}/summary`).catch(() => null)
              : Promise.resolve(null),
          ]);
          return { project, members: membersRes, summary: summaryRes };
        })
      );

      // Build node map
      const nodeMap = new Map<number, HierarchyNode>();

      const makeNode = (params: {
        id: number;
        fullName: string;
        username: string;
        roleName: string;
        level: number;
        departmentName?: string | null;
        isMe?: boolean;
        isManagerAnchor?: boolean;
      }): HierarchyNode => ({
        ...params,
        ownedProjects: [],
        assignedProjects: [],
        workload: { total: 0, open: 0, overdue: 0 },
        myTasks: params.isMe ? myTasksRes.items : [],
        children: [],
      });

      const meNode = makeNode({
        id: user.id,
        fullName: user.fullName,
        username: user.username,
        roleName: user.role,
        level: user.level,
        departmentName: user.department?.name || null,
        isMe: true,
      });
      nodeMap.set(user.id, meNode);

      for (const u of usersRes.items) {
        if (!nodeMap.has(u.id)) {
          nodeMap.set(u.id, makeNode({
            id: u.id,
            fullName: u.fullName,
            username: u.username,
            roleName: u.role.name,
            level: u.role.level,
            departmentName: u.department?.name || null,
          }));
        }
      }

      // Attach projects, project roles, and workload
      for (const { project, members, summary } of projectMeta) {
        const ownerId = project.owner?.id;
        const ownerNode = ownerId ? nodeMap.get(ownerId) : undefined;
        if (ownerNode) {
          ownerNode.ownedProjects.push(project);
        }
        for (const m of members) {
          const mNode = nodeMap.get(m.userId);
          if (mNode && m.userId !== ownerId) {
            mNode.assignedProjects.push({ project, projectRole: m.projectRole });
          }
        }
        if (summary) {
          for (const w of summary.workload) {
            if (!w.assignee) continue;
            const wNode = nodeMap.get(w.assignee.id);
            if (wNode) {
              wNode.workload.total += w.total;
              wNode.workload.open += w.open;
              wNode.workload.overdue += w.overdue;
            }
          }
        }
      }

      // If Member (or any user without workload from summary), compute workload from myTasks
      if (meNode.workload.total === 0 && myTasksRes.items.length > 0) {
        const openTasks = myTasksRes.items.filter((t) => t.status !== 'DONE');
        const todayStr = new Date().toISOString().slice(0, 10);
        meNode.workload = {
          total: myTasksRes.items.length,
          open: openTasks.length,
          overdue: openTasks.filter((t) => t.dueDate && t.dueDate < todayStr).length,
        };
      }

      // Link subordinates via manager.id
      const parentNameMap = new Map<number, string | null>();
      parentNameMap.set(user.id, user.manager?.fullName || null);

      for (const u of usersRes.items) {
        const node = nodeMap.get(u.id)!;
        const mgrId = u.manager?.id;
        if (mgrId && nodeMap.has(mgrId) && mgrId !== u.id) {
          nodeMap.get(mgrId)!.children.push(node);
          parentNameMap.set(u.id, u.manager!.fullName);
        } else {
          // Fallback: attach under meNode so nobody is orphaned
          meNode.children.push(node);
          parentNameMap.set(u.id, u.manager?.fullName || user.fullName);
        }
      }

      // Sort children recursively by level ASC, then fullName ASC
      const sortChildren = (n: HierarchyNode) => {
        n.children.sort((a, b) => a.level - b.level || a.fullName.localeCompare(b.fullName));
        n.children.forEach(sortChildren);
      };
      sortChildren(meNode);

      // Upward reporting bridge for non-L1 users who have a reporting manager
      let roots: HierarchyNode[] = [meNode];
      if (user.manager && !nodeMap.has(user.manager.id)) {
        const mgrAnchor = makeNode({
          id: user.manager.id,
          fullName: user.manager.fullName,
          username: user.manager.username,
          roleName: 'Reporting Manager',
          level: Math.max(1, user.level - 1),
          isManagerAnchor: true,
        });
        mgrAnchor.children = [meNode];
        roots = [mgrAnchor];
      }

      // Build flat rows in tree order
      const flat: FlatHierarchyRow[] = [];
      const walk = (n: HierarchyNode, mgrName: string | null) => {
        flat.push({ node: n, managerName: mgrName });
        for (const c of n.children) {
          walk(c, n.fullName);
        }
      };
      roots.forEach((r) => walk(r, null));

      setRootNodes(roots);
      setFlatRows(flat);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to build hierarchy tree');
    } finally {
      setLoading(false);
    }
  }, [user, hasPermission]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (
      lastLiveEvent &&
      (lastLiveEvent.type === 'ready' ||
        lastLiveEvent.resource === 'USER' ||
        lastLiveEvent.resource === 'ROLE' ||
        lastLiveEvent.resource === 'PROJECT' ||
        lastLiveEvent.resource === 'PROJECT_MEMBER' ||
        lastLiveEvent.resource === 'TASK')
    ) {
      load();
    }
  }, [lastLiveEvent, load]);

  return { rootNodes, flatRows, loading, error, reload: load };
}
