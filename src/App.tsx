import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { AppLayout } from './components/layout/AppLayout';
import { LoginPage } from './pages/LoginPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { DashboardPage } from './pages/DashboardPage';
import { UsersPage } from './pages/UsersPage';
import { RolesPage } from './pages/RolesPage';
import { PermissionsPage } from './pages/PermissionsPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { ProjectDetailPage } from './pages/ProjectDetailPage';
import { TasksPage } from './pages/TasksPage';
import { AttendanceDashboardPage } from './pages/AttendanceDashboardPage';
import { LeavesPage } from './pages/LeavesPage';
import { LeaveSettingsPage } from './pages/LeaveSettingsPage';
import { DepartmentsPage } from './pages/DepartmentsPage';
import { ProfileSecurityPage } from './pages/ProfileSecurityPage';
import { HierarchyBridgePage } from './pages/HierarchyBridgePage';
import { ShiftsPage } from './pages/ShiftsPage';
import { NotificationPreferencesPage } from './pages/NotificationPreferencesPage';
import { ChatPage } from './pages/ChatPage';

export function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />

            <Route
              element={
                <ProtectedRoute>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/hierarchy" element={<HierarchyBridgePage />} />
              <Route
                path="/projects"
                element={
                  <ProtectedRoute permission="PROJECT_VIEW">
                    <ProjectsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/projects/:id"
                element={
                  <ProtectedRoute permission="PROJECT_VIEW">
                    <ProjectDetailPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/tasks"
                element={
                  <ProtectedRoute permission="TASK_VIEW">
                    <TasksPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/tasks/my"
                element={
                  <ProtectedRoute permission="TASK_VIEW">
                    <TasksPage />
                  </ProtectedRoute>
                }
              />
              <Route path="/attendance" element={<AttendanceDashboardPage />} />
              <Route
                path="/shifts"
                element={
                  <ProtectedRoute permission="ATTENDANCE_MANAGE">
                    <ShiftsPage />
                  </ProtectedRoute>
                }
              />
              <Route path="/leaves" element={<LeavesPage />} />
              <Route path="/chat" element={<ChatPage />} />
              <Route path="/profile" element={<ProfileSecurityPage />} />
              <Route path="/notifications/preferences" element={<NotificationPreferencesPage />} />
              <Route
                path="/leave-settings"
                element={
                  <ProtectedRoute permission="LEAVE_POLICY_MANAGE">
                    <LeaveSettingsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/departments"
                element={
                  <ProtectedRoute permission="DEPARTMENT_MANAGE">
                    <DepartmentsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/users"
                element={
                  <ProtectedRoute permissions={['USER_VIEW', 'USER_CREATE']}>
                    <UsersPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/roles"
                element={
                  <ProtectedRoute permissions={['ROLE_VIEW', 'ROLE_CREATE']}>
                    <RolesPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/permissions"
                element={
                  <ProtectedRoute permission="ROLE_VIEW">
                    <PermissionsPage />
                  </ProtectedRoute>
                }
              />
            </Route>

            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
    </ThemeProvider>
  );
}

export default App;
