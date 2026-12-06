import { Bell, CalendarDays, CircleHelp, Menu, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatLongDate } from '../../utils/dates';

export default function Topbar({ schoolDay, onMenu, user, unreadCount = 0 }) {
  return (
    <header className="no-print sticky top-0 z-20 flex items-center gap-3 border-b border-slate-100 bg-white/90 px-4 py-3 backdrop-blur lg:px-8">
      <button type="button" onClick={onMenu} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden" aria-label="Open menu">
        <Menu className="h-5 w-5" />
      </button>
      <label className="relative hidden max-w-md flex-1 md:block">
        <span className="sr-only">Global search</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
        <input
          type="search"
          placeholder="Search teacher, subject code (e.g. SIN-10A), or room…"
          className="w-full rounded-lg bg-slate-50 py-2 pl-9 pr-3 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-100"
        />
      </label>
      <div className="ml-auto flex items-center gap-3">
        <span className="hidden items-center gap-2 rounded-lg bg-primary-50 px-3 py-1.5 text-sm font-medium text-slate-700 sm:inline-flex">
          <CalendarDays className="h-4 w-4 text-primary-600" aria-hidden="true" />
          {formatLongDate(schoolDay)}
        </span>
        <button type="button" className="rounded-full p-2 text-slate-600 hover:bg-slate-100" aria-label="Help">
          <CircleHelp className="h-5 w-5" />
        </button>
        {/* SRSL-103: the bell opens the Notifications page and shows the unread count */}
        <Link
          to="/notifications"
          className="relative rounded-full p-2 text-slate-600 hover:bg-slate-100"
          aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'}
        >
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600         px-1 text-[10px] font-bold text-white">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </Link>
        <span className="hidden text-sm font-semibold text-slate-800 sm:inline">{user.role === 'ADMIN' ? 'Admin' : user.fullName}</span>
      </div>
    </header>
  );
}
