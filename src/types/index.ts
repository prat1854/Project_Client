export interface PageResult<T> {
  items: T[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
}

export interface UserBrief {
  id: number;
  fullName: string;
  username: string;
}

export interface Department {
  id: number;
  name: string;
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Role {
  id: number;
  name: string;
  description: string | null;
  level: number;
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Permission {
  id: number;
  code: string;
  module: string;
  description: string;
}

export interface AuthMe {
  id: number;
  fullName: string;
  username: string;
  email: string;
  role: string;
  level: number;
  department: { id: number; name: string } | null;
  manager: UserBrief | null;
  permissions: string[];
}

export interface ShiftItem {
  id: number;
  name: string;
  startTime: string;
  endTime: string;
  endsNextDay?: boolean;
  graceMinutes?: number;
  breakMinutes?: number;
  defaultShift?: boolean;
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface UserItem {
  id: number;
  fullName: string;
  username: string;
  email: string;
  role: { id: number; name: string; level: number };
  department: { id: number; name: string } | null;
  manager: UserBrief | null;
  shift?: { id: number; name: string; startTime: string; endTime: string } | null;
  joiningDate: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export type ProjectStatus = 'PLANNED' | 'ACTIVE' | 'ON_HOLD' | 'COMPLETED';
export type ProjectRole = 'OWNER' | 'LEAD' | 'MEMBER' | 'VIEWER';

export interface Project {
  id: number;
  name: string;
  description: string | null;
  owner: UserBrief;
  startDate: string | null;
  endDate: string | null;
  status: ProjectStatus;
  archived: boolean;
  myRole?: ProjectRole | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectMember {
  userId: number;
  fullName: string;
  username: string;
  role: string;
  projectRole: ProjectRole;
  active: boolean;
  addedAt: string;
}

export interface Milestone {
  id: number;
  projectId: number;
  name: string;
  description: string | null;
  dueDate: string | null;
  completed: boolean;
  completedAt: string | null;
  overdue: boolean;
  totalTasks: number;
  doneTasks: number;
  createdAt: string;
  updatedAt: string;
}

export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'IN_REVIEW' | 'DONE';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH';

export interface Task {
  id: number;
  project: { id: number; name: string };
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  assignee: UserBrief | null;
  createdBy: UserBrief;
  dueDate: string | null;
  milestone?: { id: number; name: string } | null;
  createdAt: string;
  updatedAt: string;
}

export interface TaskComment {
  id: number;
  text: string;
  author: UserBrief;
  createdAt: string;
}

export interface ActivityChange {
  field: string;
  from: string | null;
  to: string | null;
}

export interface ActivityEntry {
  id: number;
  type: string;
  actor: UserBrief;
  task: { id: number; title: string } | null;
  changes: ActivityChange[];
  createdAt: string;
}

export interface ProjectSummary {
  id: number;
  name: string;
  status: ProjectStatus;
  endDate: string | null;
  archived: boolean;
  progressPercent: number;
  tasks: {
    total: number;
    open: number;
    overdue: number;
    dueSoon: number;
    byStatus: Record<TaskStatus, number>;
  };
  workload: Array<{
    assignee: UserBrief | null;
    total: number;
    open: number;
    overdue: number;
  }>;
}

export interface DashboardData {
  projects: {
    total: number;
    byStatus: Record<ProjectStatus, number>;
  } | null;
  tasks: {
    total: number;
    open: number;
    overdue: number;
    dueSoon: number;
    byStatus: Record<TaskStatus, number>;
  } | null;
  myTasks: {
    total: number;
    open: number;
    overdue: number;
    dueSoon: number;
    byStatus: Record<TaskStatus, number>;
  } | null;
  attendanceToday?: {
    date: string;
    present: number;
    fromHome: number;
    late: number;
    notRecorded: number;
    byStatus?: Record<string, number>;
  } | null;
  pendingApprovals?: {
    leave: number;
    corrections: number;
  } | null;
}

export interface AppNotification {
  id: number;
  type: string;
  actor: UserBrief;
  task: { id: number; title: string } | null;
  project: { id: number; name: string } | null;
  leave: {
    id: number;
    leaveType: string;
    startDate: string;
    endDate: string;
    status: string;
  } | null;
  read: boolean;
  createdAt: string;
}

export interface AttendanceRecord {
  id: number;
  user: UserBrief;
  date: string;
  checkInAt: string | null;
  checkOutAt: string | null;
  workedMinutes: number | null;
  correctedBy: UserBrief | null;
}

export interface AttendanceMyMonth {
  month: string;
  daysPresent: number;
  daysFromHome?: number;
  daysLate?: number;
  workedMinutes: number;
  days: AttendanceRecord[];
}

export interface AttendanceCalendarResponse {
  month: string;
  user: UserBrief;
  totals: {
    PRESENT: number;
    HALF_DAY: number;
    LEAVE: number;
    HOLIDAY: number;
    WEEKEND: number;
    ABSENT: number;
  };
  days: Array<{
    date: string;
    status: 'PRESENT' | 'HALF_DAY' | 'LEAVE' | 'HOLIDAY' | 'WEEKEND' | 'ABSENT' | null;
    holiday: { id: number; name: string } | null;
    leave: Array<{ id: number; leaveType: string; halfDay: string | null }>;
    checkInAt: string | null;
    checkOutAt: string | null;
  }>;
}

export interface LeaveType {
  id: number;
  name: string;
  paid: boolean;
  daysPerYear: number | null;
  backdateDays: number;
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface DepartmentLeaveLimit {
  leaveType: { id: number; name: string; paid: boolean };
  allowed: boolean;
  daysPerYear: number | null;
  isDefault: boolean;
}

export interface Holiday {
  id: number;
  date: string;
  name: string;
}

export interface LeaveBalance {
  leaveType: { id: number; name: string; paid: boolean };
  year: number;
  allowed: boolean;
  entitled: number | null;
  adjusted: number;
  used: number;
  pending: number;
  remaining: number | null;
}

export interface LeavePreview {
  days: number;
  skipped: Array<{ date: string; reason: string }>;
  balances: Array<{ year: number; days: number; before: number | null; after: number | null }>;
}

export interface LeaveRequestItem {
  id: number;
  user: UserBrief;
  leaveType: { id: number; name: string; paid: boolean };
  startDate: string;
  endDate: string;
  halfDay: 'FIRST_HALF' | 'SECOND_HALF' | null;
  days: number;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
  decidedBy: UserBrief | null;
  decidedAt: string | null;
  decisionNote: string | null;
  cancelledBy: UserBrief | null;
  cancelledAt: string | null;
  createdAt: string;
}

export interface LeaveDetailResponse {
  leave: LeaveRequestItem;
  canDecide: boolean;
  colleaguesAway: Array<{
    user: UserBrief;
    startDate: string;
    endDate: string;
    halfDay: string | null;
    status: string;
  }>;
  tasksDue: Array<{
    id: number;
    title: string;
    dueDate: string;
    status: TaskStatus;
  }>;
}

export interface LeaveCalendarEntry {
  user: UserBrief;
  startDate: string;
  endDate: string;
  halfDay: string | null;
  status: string;
}

export interface UserProfileResponse {
  id: number;
  fullName: string;
  username: string;
  email: string;
  role: { id?: number; name: string; level: number } | string;
  level?: number;
  department: { id: number; name: string } | null;
  manager: UserBrief | null;
  joiningDate: string | null;
  shift: {
    id: number;
    name: string;
    startTime: string;
    endTime: string;
    graceMinutes?: number;
    breakMinutes?: number;
  } | null;
  team: Array<UserBrief & { roleName?: string; level?: number }>;
  projects: Array<{
    id: number;
    name: string;
    status?: ProjectStatus;
    myRole: ProjectRole;
    openTasks: number;
  }>;
}

export interface ChannelPreferenceItem {
  type: string;
  inApp: boolean;
  email: boolean;
}

export interface NotificationPreferencesResponse {
  emailAvailable: boolean;
  taskReminderDays?: number;
  preferences: ChannelPreferenceItem[];
}

export interface AttendanceCorrectionItem {
  id: number;
  user?: UserBrief;
  date: string;
  checkInTime: string | null;
  checkOutTime: string | null;
  workMode?: 'OFFICE' | 'HOME';
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
  decisionNote?: string | null;
  decidedBy?: UserBrief | null;
  createdAt: string;
}

export interface UserHandoverSummary {
  nothingLeft: boolean;
  openTasks: Array<{ id: number; title: string; project?: { id: number; name: string }; status?: string }>;
  ownedProjects: Array<{ id: number; name: string; status?: string }>;
  directReports: Array<UserBrief>;
}

export type ChatType = 'DIRECT' | 'PROJECT';

export interface ChatMessageItem {
  id: number;
  conversationId: number;
  sender: UserBrief;
  content: string | null;
  edited: boolean;
  deleted: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ChatConversationItem {
  id: number;
  type: ChatType;
  otherUser: UserBrief | null;
  project: { id: number; name: string; status: ProjectStatus } | null;
  participantCount: number;
  lastMessage: ChatMessageItem | null;
  unreadCount: number;
  updatedAt: string;
}
