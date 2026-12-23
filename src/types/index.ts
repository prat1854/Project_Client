export interface RoleSummary {
  id: string;
  name: string;
  level: number;
  isActive: boolean;
  description?: string | null;
  isSystem?: boolean;
  _count?: {
    users: number;
    permissions: number;
  };
}

export interface User {
  id: string;
  name: string;
  email: string;
  jobTitle: string | null;
  avatarColor: string;
  isActive: boolean;
  roleId: string;
  role: RoleSummary;
  permissions?: string[];
  createdAt?: string;
}

export interface Permission {
  id: string;
  module: string;
  action: string;
  description?: string | null;
}

export interface RoleWithPermissions {
  id: string;
  name: string;
  description: string | null;
  level: number;
  isActive: boolean;
  isSystem: boolean;
  userCount: number;
  permissionIds: string[];
}

export type ProjectStatus = 'PLANNING' | 'ACTIVE' | 'ON_HOLD' | 'COMPLETED';

export interface ProjectMemberUser {
  id: string;
  name: string;
  email: string;
  avatarColor: string;
  jobTitle?: string | null;
  role?: { name: string };
}

export interface Project {
  id: string;
  name: string;
  key: string;
  description: string | null;
  status: ProjectStatus;
  isArchived: boolean;
  startDate: string | null;
  endDate: string | null;
  ownerId: string;
  owner: {
    id: string;
    name: string;
    email?: string;
    avatarColor: string;
    jobTitle?: string | null;
  };
  members: ProjectMemberUser[];
  totalTasks: number;
  completedTasks: number;
  progress: number;
  tasks?: Task[];
  createdAt: string;
  updatedAt: string;
}

export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'IN_REVIEW' | 'DONE';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

export interface TaskComment {
  id: string;
  content: string;
  taskId: string;
  authorId: string;
  author: {
    id: string;
    name: string;
    avatarColor: string;
    role?: { name: string };
  };
  createdAt: string;
}

export interface Task {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  progress: number;
  dueDate: string | null;
  projectId: string;
  project?: {
    id: string;
    name: string;
    key: string;
    isArchived: boolean;
  };
  assigneeId: string | null;
  assignee?: {
    id: string;
    name: string;
    email?: string;
    avatarColor: string;
    jobTitle?: string | null;
  } | null;
  creatorId: string;
  creator?: {
    id: string;
    name: string;
    avatarColor?: string;
  };
  comments?: TaskComment[];
  _count?: {
    comments: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface ActivityLog {
  id: string;
  action: string;
  module: string;
  targetId: string | null;
  details: string;
  actorId: string;
  actor: {
    id: string;
    name: string;
    avatarColor: string;
    role: { name: string };
  };
  createdAt: string;
}

export interface DashboardData {
  stats: {
    totalUsers: number;
    activeUsers: number;
    totalProjects: number;
    activeProjects: number;
    totalTasks: number;
    pendingTasks: number;
    completedTasks: number;
  };
  tasksByStatus: Record<TaskStatus, number>;
  recentActivities: ActivityLog[];
  projectsOverview: Array<{
    id: string;
    name: string;
    key: string;
    status: ProjectStatus;
    owner: { id: string; name: string; avatarColor: string };
    memberCount: number;
    totalTasks: number;
    completedTasks: number;
    progress: number;
  }>;
}

export interface Shift {
  id: string;
  name: string;
  startTime: string;
  endTime: string;
  graceMinutes: number;
  weeklyOffs: string;
  isActive: boolean;
  _count?: { users: number };
}

export interface Holiday {
  id: string;
  name: string;
  date: string;
  type: 'COMPANY' | 'PUBLIC';
  description?: string | null;
}

export interface AttendanceRecord {
  id: string;
  userId: string;
  date: string;
  checkIn: string | null;
  checkOut: string | null;
  breakStart: string | null;
  breakMinutes: number;
  workingMinutes: number;
  lateMinutes: number;
  earlyDepartureMinutes: number;
  status: 'PRESENT' | 'ABSENT' | 'HALF_DAY' | 'LEAVE' | 'WEEKLY_OFF' | 'HOLIDAY' | 'WFH' | 'LATE';
  workMode: 'OFFICE' | 'WFH';
  notes: string | null;
  auditLogs?: Array<{
    id: string;
    action: string;
    previousData: string;
    newData: string;
    reason: string;
    createdAt: string;
    actor: { id: string; name: string };
  }>;
}

export interface AttendanceCalendarDay {
  date: string;
  day: number;
  dayOfWeek: number;
  status: string;
  holidayName?: string;
  record: AttendanceRecord | null;
}

export interface AttendanceDashboardData {
  month: string;
  employee: {
    id: string;
    name: string;
    email: string;
    employeeCode: string | null;
    department: string | null;
    jobTitle: string | null;
    joiningDate: string | null;
    leaveBalance: number;
    manager: { id: string; name: string; email: string } | null;
    shift: Shift | null;
  };
  summary: {
    present: number;
    absent: number;
    halfDay: number;
    leave: number;
    wfh: number;
    late: number;
    weeklyOff: number;
    holiday: number;
    totalWorkingMinutes: number;
    lateArrivals: number;
    earlyDepartures: number;
    workingDaysElapsed: number;
    attendancePercentage: number;
  };
  calendar: AttendanceCalendarDay[];
  upcomingHolidays: Holiday[];
}

export interface AttendanceCorrection {
  id: string;
  userId: string;
  date: string;
  requestedCheckIn: string | null;
  requestedCheckOut: string | null;
  requestedStatus: string | null;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewNotes: string | null;
  reviewedAt: string | null;
  createdAt: string;
  user: {
    id: string;
    name: string;
    email?: string;
    employeeCode?: string | null;
    department?: string | null;
  };
  reviewer?: { id: string; name: string } | null;
}

export interface LeaveRequest {
  id: string;
  userId: string;
  leaveType: 'CASUAL' | 'SICK' | 'EARNED' | 'UNPAID';
  startDate: string;
  endDate: string;
  days: number;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewNotes: string | null;
  reviewedAt: string | null;
  createdAt: string;
  user: {
    id: string;
    name: string;
    email?: string;
    employeeCode?: string | null;
    department?: string | null;
    leaveBalance?: number;
  };
  reviewer?: { id: string; name: string } | null;
}

