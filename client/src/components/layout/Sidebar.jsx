import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard, CalendarCheck, RefreshCcwDot, CalendarDays, Contact, BookOpen, DoorOpen,
  BarChart3, SlidersHorizontal, LogOut, BadgeCheck, Bell,
} from 'lucide-react';

// One list drives the whole menu, so adding a screen is a one-line change.
const MAIN_NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/attendance', label: 'Daily Attendance', icon: CalendarCheck },
  { to: '/relief', label: 'Relief Assignments', icon: RefreshCcwDot },
  { to: '/timetable', label: 'Master Timetable', icon: CalendarDays },
];
const TEACHER_NAV = [
  { to: '/teacher/today', label: 'My Dashboard', icon: LayoutDashboard },
  { to: '/notifications', label: 'Notifications', icon: Bell },
];
const REGISTRY_NAV = [
  { to: '/registry/teachers', label: 'Teachers Registry', icon: Contact },
  { to: '/registry/subjects', label: 'Subjects & Load', icon: BookOpen },
  { to: '/registry/classes', label: 'Classes & Sections', icon: DoorOpen },
];
const FOOTER_NAV = [
  { to: '/reports', label: 'Reports & AI Insights', icon: BarChart3 },
  { to: '/settings', label: 'Settings', icon: SlidersHorizontal },
];

function NavItem({ to, label, icon: Icon, small, onNavigate }) {
  return (
    <NavLink
      to={to}
      onClick={onNavigate}
      className={({ isActive }) =>
        `flex items-center gap-3 rounded-lg px-3 ${small ? 'py-1.5 text-sm' : 'py-2.5 text-[15px]'} font-medium transition-colors ${
          isActive ? 'bg-primary-600 text-white shadow-sm' : 'text-slate-700 hover:bg-slate-100'
        }`
      }
    >
      <Icon className={small ? 'h-4 w-4' : 'h-5 w-5'} aria-hidden="true" />
      {label}
    </NavLink>
  );
}

export default function Sidebar({ user, open, onNavigate, onLogout }) {
  return (
    <aside
      className={`no-print fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-slate-100 bg-white transition-transform
        lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}
      aria-label="Main navigation"
    >
      <div className="flex items-center gap-3 px-6 py-5">
        <img src="/logo-mark.svg" alt="" className="h-10 w-auto shrink-0" />
        <div>
          <p className="text-lg font-semibold leading-tight text-primary-700">SmartRelief SL</p>
          <p className="text-xs text-slate-500">School Portal</p>
        </div>
      </div>

      <div className="mx-4 mb-4 flex items-center justify-between rounded-xl bg-primary-50 px-3 py-2.5">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Selected Institution</p>
          <p className="text-sm font-semibold text-slate-800">Hemamali Maha Vidyalaya</p>
        </div>
        <BadgeCheck className="h-5 w-5 text-primary-600" aria-hidden="true" />
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-4">
        {(user.role === 'ADMIN' ? MAIN_NAV : TEACHER_NAV).map((item) => (
          <NavItem key={item.to} {...item} onNavigate={onNavigate} />
        ))}
        {user.role === 'ADMIN' && (
          <>
            <p className="px-3 pb-1 pt-5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">School Registry</p>
            {REGISTRY_NAV.map((item) => <NavItem key={item.to} {...item} small onNavigate={onNavigate} />)}
            <div className="pt-4" />
            {FOOTER_NAV.map((item) => <NavItem key={item.to} {...item} onNavigate={onNavigate} />)}
          </>
        )}
      </nav>

      <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-5 py-4">
        <div>
          <p className="text-sm font-semibold text-slate-800">{user.fullName}</p>
          <p className="text-xs text-slate-500">{user.role === 'ADMIN' ? 'Admin' : 'Teacher'}</p>
        </div>
        <button type="button" onClick={onLogout} className="rounded-lg p-2 text-slate-500 hover:bg-slate-200" aria-label="Log out">
          <LogOut className="h-5 w-5" />
        </button>
      </div>
    </aside>
  );
}
