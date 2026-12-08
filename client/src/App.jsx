
import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';

import AppLayout from './components/layout/AppLayout';
import PlaceholderPage from './pages/PlaceholderPage';
import LoginPlaceholder from './pages/LoginPlaceholder';
import CsvUploadPage from './pages/CsvUploadPage';
import TeacherTimelinePage from './features/relief/TeacherTimelinePage';

import SchoolDataManagementPage from './features/master-data/SchoolDataManagementPage';
import MasterTimetablePage from './features/timetable/MasterTimetablePage';
import DailyAttendancePage from './features/attendance/DailyAttendancePage';
import DashboardPage from './features/relief/DashboardPage';
import ReliefAssignmentsPage from './features/relief/ReliefAssignmentsPage';
import TeacherWorkloadPage from './features/master-data/TeacherWorkloadPage';
import { LoadingState } from './components/ui/States';

// Load Reports only when the page is opened.
const ReportsPage = lazy(() => import('./features/reports/ReportsPage'));

export default function App() {
  return (
    <Routes>
      {/* Public login page */}
      <Route path="/login" element={<LoginPlaceholder />} />

      {/* Application area */}
      <Route element={<AppLayout />}>
        {/* Opening the website redirects to Login */}
        <Route index element={<Navigate to="/login" replace />} />

        {/* Main dashboard */}
        <Route path="dashboard" element={<DashboardPage />} />

        {/* Admin and Teacher dashboards */}
        <Route
          path="admin/dashboard"
          element={<PlaceholderPage title="Admin Dashboard" />}
        />

        <Route
          path="teacher/today"
          element={<TeacherTimelinePage />}
        />

        {/* Other project pages */}
        <Route path="attendance" element={<DailyAttendancePage />} />
        <Route path="relief" element={<ReliefAssignmentsPage />} />
        <Route path="timetable" element={<MasterTimetablePage />} />

        <Route
          path="registry"
          element={<Navigate to="/registry/teachers" replace />}
        />

        <Route path="registry/:tab" element={<SchoolDataManagementPage />} />

        <Route
          path="registry/teachers/:teacherId/workload"
          element={<TeacherWorkloadPage />}
        />

        <Route path="registry/import" element={<CsvUploadPage />} />

        <Route
          path="reports"
          element={
            <Suspense fallback={<LoadingState />}>
              <ReportsPage />
            </Suspense>
          }
        />

        <Route
          path="settings"
          element={<PlaceholderPage title="Settings" jira="a later sprint" />}
        />

        <Route path="*" element={<PlaceholderPage title="Page not found" />} />
      </Route>
    </Routes>
  );
}
