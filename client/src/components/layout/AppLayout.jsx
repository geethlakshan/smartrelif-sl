
import { useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import { lastSchoolDay } from '../../utils/dates';
import { TOKEN_STORAGE_KEY } from '../../services/api';

export default function AppLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();

  // Get the currently logged-in user's information.
  const [user] = useState(() => {
    try {
      const savedUser = localStorage.getItem('srsl_user');

      if (savedUser) {
        return JSON.parse(savedUser);
      }

      return { fullName: 'User', role: 'USER' };
    } catch {
      return { fullName: 'User', role: 'USER' };
    }
  });

  // Log out the current user.
  const logout = () => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem('srsl_user');
    navigate('/login', { replace: true });
  };

  return (
    <div className="flex min-h-screen">
      <Sidebar
        user={user}
        open={menuOpen}
        onNavigate={() => setMenuOpen(false)}
        onLogout={logout}
      />

      {menuOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/30 lg:hidden"
          onClick={() => setMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          schoolDay={lastSchoolDay()}
          user={user}
          onMenu={() => setMenuOpen(true)}
        />

        <main className="flex-1 px-4 py-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
