import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';

import AppLayout from './components/layout/AppLayout';
import ServerStartup from './components/layout/ServerStartup';
import { USE_MOCKS } from './services/api';
import PlaceholderPage from './pages/PlaceholderPage';
import LoginPage from './pages/LoginPage';
import CsvUploadPage from './pages/CsvUploadPage';
import TeacherTimelinePage from './features/relief/TeacherTimelinePage';

import SchoolDataManagementPage from './features/master-data/SchoolDataManagementPage';
import MasterTimetablePage from './features/timetable/MasterTimetablePage';
import DailyAttendancePage from './features/attendance/DailyAttendancePage';
import DashboardPage from './features/relief/DashboardPage';
import ReliefAssignmentsPage from './features/relief/ReliefAssignmentsPage';
import TeacherWorkloadPage from './features/master-data/TeacherWorkloadPage';
import { LoadingState } from './components/ui/States';
import NotificationsPage from './features/notifications/NotificationsPage';
import TeacherDashboard from './features/teacher/TeacherDashboard';

// Reports pulls in the chart and Markdown libraries, so it is loaded only when opened.
const ReportsPage = lazy(() => import('./features/reports/ReportsPage'));

export default function App() {
  const routes = <AppRoutes />;
  return USE_MOCKS ? routes : <ServerStartup>{routes}</ServerStartup>;
}

function AppRoutes() {
  return (
    <Routes>
      {/* Public login page */}
      <Route path="/login" element={<LoginPage />} />

      <Route element={<AppLayout />}>
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="admin/dashboard" element={<Navigate to="/dashboard" replace />} />
        <Route path="teacher/today" element={<TeacherDashboard />} />
        <Route path="teacher/timeline" element={<TeacherTimelinePage />} />
        <Route path="attendance" element={<DailyAttendancePage />} />
        <Route path="relief" element={<ReliefAssignmentsPage />} />
        <Route path="timetable" element={<MasterTimetablePage />} />
        <Route path="notifications" element={<NotificationsPage />} />

        <Route path="registry" element={<Navigate to="/registry/teachers" replace />} />
        <Route path="registry/:tab" element={<SchoolDataManagementPage />} />
        <Route path="registry/teachers/:teacherId/workload" element={<TeacherWorkloadPage />} />
        <Route path="registry/import" element={<CsvUploadPage />} />
        <Route path="reports" element={<Suspense fallback={<LoadingState />}><ReportsPage /></Suspense>} />
        <Route path="settings" element={<PlaceholderPage title="Settings" jira="a later sprint" />} />

        <Route path="*" element={<PlaceholderPage title="Page not found" />} />
      </Route>
    </Routes>
  );
}
