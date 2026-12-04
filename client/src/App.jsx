
import { Navigate, Route, Routes } from 'react-router-dom';

import AppLayout from './components/layout/AppLayout';
import PlaceholderPage from './pages/PlaceholderPage';
import LoginPlaceholder from './pages/LoginPlaceholder';

import SchoolDataManagementPage from './features/master-data/SchoolDataManagementPage';
import MasterTimetablePage from './features/timetable/MasterTimetablePage';
import DailyAttendancePage from './features/attendance/DailyAttendancePage';
import CsvUploadPage from './pages/CsvUploadPage';

export default function App() {
  return (
    <Routes>
      {/* Public login page */}
      <Route path="/login" element={<LoginPlaceholder />} />

      {/* Protected application area - authentication guard will be added next */}
      <Route element={<AppLayout />}>

        {/* IMPORTANT: Opening the website now shows Login */}
        <Route index element={<Navigate to="/registry/teachers" replace />} />

        {/* Admin workspace */}
        <Route
          path="admin/dashboard"
          element={<PlaceholderPage title="Admin Dashboard" />}
        />

        {/* Teacher workspace */}
        <Route
          path="teacher/today"
          element={<PlaceholderPage title="Teacher Dashboard" />}
        />

        {/* Existing project pages */}
        <Route path="dashboard" element={<PlaceholderPage title="Dashboard" jira="SRSL-59 / SRSL-60" />} />

        <Route path="attendance" element={<DailyAttendancePage />} />

        <Route path="relief" element={<PlaceholderPage title="Relief Assignments" jira="SRSL-59" />} />

        <Route path="timetable" element={<MasterTimetablePage />} />

        <Route path="registry" element={<Navigate to="/registry/teachers" replace />} />

        <Route
         path="registry/import"
         element={<CsvUploadPage />}
        />

        <Route
           path="registry/:tab"
           element={<SchoolDataManagementPage />}
        />

        

        <Route path="reports" element={<PlaceholderPage title="Reports & AI Insights" jira="SRSL-72" />} />

        <Route path="settings" element={<PlaceholderPage title="Settings" jira="a later sprint" />} />

        <Route path="*" element={<PlaceholderPage title="Page not found" />} />

      </Route>
    </Routes>
  );
}
