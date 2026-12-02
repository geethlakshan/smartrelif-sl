import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import AppLayout from './components/layout/AppLayout';
import PlaceholderPage from './pages/PlaceholderPage';
import LoginPlaceholder from './pages/LoginPlaceholder';
import SchoolDataManagementPage from './features/master-data/SchoolDataManagementPage';
import MasterTimetablePage from './features/timetable/MasterTimetablePage';
import DailyAttendancePage from './features/attendance/DailyAttendancePage';
import DashboardPage from './features/relief/DashboardPage';
import ReliefAssignmentsPage from './features/relief/ReliefAssignmentsPage';
import TeacherWorkloadPage from './features/master-data/TeacherWorkloadPage';
import { LoadingState } from './components/ui/States';

// Reports pulls in the chart and Markdown libraries, so it is loaded only when opened.
const ReportsPage = lazy(() => import('./features/reports/ReportsPage'));

/**
 * All routes in one place. Each teammate swaps their PlaceholderPage for the
 * real screen when their task lands.
 */
export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPlaceholder />} />
      <Route element={<AppLayout />}>
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="attendance" element={<DailyAttendancePage />} />
        <Route path="relief" element={<ReliefAssignmentsPage />} />
        <Route path="timetable" element={<MasterTimetablePage />} />
        <Route path="registry" element={<Navigate to="/registry/teachers" replace />} />
        <Route path="registry/:tab" element={<SchoolDataManagementPage />} />
        <Route path="registry/teachers/:teacherId/workload" element={<TeacherWorkloadPage />} />
        <Route path="registry/import" element={<PlaceholderPage title="CSV Bulk Import" jira="SRSL-42" owner="S. M. Weerasingha" />} />
        <Route path="reports" element={<Suspense fallback={<LoadingState />}><ReportsPage /></Suspense>} />
        <Route path="settings" element={<PlaceholderPage title="Settings" jira="a later sprint" />} />
        <Route path="*" element={<PlaceholderPage title="Page not found" jira="no task (check the link)" />} />
      </Route>
    </Routes>
  );
}
