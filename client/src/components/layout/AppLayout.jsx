import { useEffect, useState } from 'react';
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import { lastSchoolDay } from '../../utils/dates';
import { api, getToken, TOKEN_STORAGE_KEY, USE_MOCKS } from '../../services/api';
import { useNotifications } from '../../hooks/useNotifications';
import { useAsync } from '../../hooks/useAsync';
import { ErrorState, LoadingState } from '../ui/States';

// Identity used by the sample-data demo.
const DEMO_ADMIN = { fullName: 'Mr. K. M. Bandara', role: 'ADMIN' };

/**
 * Admin portal shell: sidebar + top bar around whichever page the route picks.
 * <Outlet /> is where React Router renders the child route.
 */
export default function AppLayout() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const token = getToken();
  const session = useAsync(async () => {
    if (!USE_MOCKS && token) return (await api.get('/api/auth/me')).user;
    return null;
  }, [token]);

  useEffect(() => {
    if (USE_MOCKS) return;
    const onUnauthorized = () => {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      navigate('/login', { replace: true });
    };
    window.addEventListener('srsl:unauthorized', onUnauthorized);
    return () => window.removeEventListener('srsl:unauthorized', onUnauthorized);
  }, [navigate]);

  if (USE_MOCKS) return <PortalLayout user={DEMO_ADMIN} />;
  if (!token || session.error?.status === 401) return <Navigate to="/login" replace />;
  if (session.loading) return <LoadingState label="Checking your session…" />;
  if (session.error) return <ErrorState error={session.error} onRetry={session.reload} />;
  const user = session.data;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'TEACHER' && !['/teacher/today', '/teacher/timeline', '/notifications'].includes(pathname.replace(/\/$/, ''))) {
    return <Navigate to="/teacher/today" replace />;
  }
  return <PortalLayout key={user.userId} user={user} />;
}

function PortalLayout({ user }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();
  const notifications = useNotifications(undefined, user.userId);

  const logout = () => {
    try { localStorage.removeItem(TOKEN_STORAGE_KEY); } catch { /* storage blocked */ }
    navigate('/login');
  };

  return (
    <div className="flex min-h-screen">
      <Sidebar user={user} open={menuOpen} onNavigate={() => setMenuOpen(false)} onLogout={logout} />
      {menuOpen && <div className="fixed inset-0 z-30 bg-slate-900/30 lg:hidden" onClick={() => setMenuOpen(false)} aria-hidden="true" />}
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar schoolDay={lastSchoolDay()} user={user} unreadCount={notifications.unreadCount} onMenu={() => setMenuOpen(true)} />
        <main className="flex-1 px-4 py-6 lg:px-8">
          <Outlet context={{ ...notifications, user }} />
        </main>
      </div>
    </div>
  );
}
