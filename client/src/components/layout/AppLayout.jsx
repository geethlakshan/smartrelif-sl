import { useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import { lastSchoolDay } from '../../utils/dates';
import { TOKEN_STORAGE_KEY } from '../../services/api';
import { useNotifications } from '../../hooks/useNotifications';

// Until the login page (SRSL-29/31) stores a real user, show the seeded admin.
const DEMO_ADMIN = { fullName: 'Mr. K. M. Bandara', role: 'ADMIN' };

/**
 * Admin portal shell: sidebar + top bar around whichever page the route picks.
 * <Outlet /> is where React Router renders the child route.
 */
export default function AppLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();
  const notifications = useNotifications();

  const logout = () => {
    try { localStorage.removeItem(TOKEN_STORAGE_KEY); } catch { /* storage blocked */ }
    navigate('/login');
  };

  return (
    <div className="flex min-h-screen">
      <Sidebar user={DEMO_ADMIN} open={menuOpen} onNavigate={() => setMenuOpen(false)} onLogout={logout} />
      {menuOpen && <div className="fixed inset-0 z-30 bg-slate-900/30 lg:hidden" onClick={() => setMenuOpen(false)} aria-hidden="true" />}
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar schoolDay={lastSchoolDay()} user={DEMO_ADMIN} unreadCount={notifications.unreadCount} onMenu={() => setMenuOpen(true)} />
        <main className="flex-1 px-4 py-6 lg:px-8">
          <Outlet context={notifications} />
        </main>
      </div>
    </div>
  );
}
