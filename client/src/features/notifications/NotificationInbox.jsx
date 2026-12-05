import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bell, CheckCheck, Clock, RefreshCw, UserCheck, BookOpen } from 'lucide-react';
import {
  fetchNotifications,
  getReadNotificationIds,
  markAllNotificationsRead,
  markNotificationRead,
} from '../../services/notificationService';
import { formatLongDate } from '../../utils/dates';

function formatShortDate(value) {
  if (!value) return 'Today';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value);
  return formatLongDate(parsed.toISOString().slice(0, 10));
}

export default function NotificationInbox({ onUnreadChange, compact = false }) {
  const [items, setItems] = useState([]);
  const [readIds, setReadIds] = useState(() => getReadNotificationIds());
  const [filter, setFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const runFetch = useCallback(async (signal, isManualRefresh = false) => {
    if (isManualRefresh) {
      setLoading(true);
      setError('');
    }
    try {
      const list = await fetchNotifications({ signal });
      if (signal?.aborted) return [];
      return list;
    } catch (err) {
      if (err.name === 'AbortError') return null;
      throw err;
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    Promise.resolve().then(async () => {
      try {
        const list = await runFetch(controller.signal, false);
        if (!active || !list) return;
        const currentRead = getReadNotificationIds();
        setItems(list);
        setReadIds(currentRead);
        setError('');
        const unread = list.filter((n) => !currentRead.has(String(n.notificationId))).length;
        onUnreadChange?.(unread);
      } catch (err) {
        if (!active) return;
        setError(err.message || 'Could not load notifications.');
      } finally {
        if (active) setLoading(false);
      }
    });

    return () => {
      active = false;
      controller.abort();
    };
  }, [onUnreadChange, runFetch]);

  const handleRefresh = async () => {
    try {
      const list = await runFetch(undefined, true);
      if (!list) return;
      const currentRead = getReadNotificationIds();
      setItems(list);
      setReadIds(currentRead);
      const unread = list.filter((n) => !currentRead.has(String(n.notificationId))).length;
      onUnreadChange?.(unread);
    } catch (err) {
      setError(err.message || 'Could not load notifications.');
    } finally {
      setLoading(false);
    }
  };

  const unreadCount = useMemo(
    () => items.filter((n) => !readIds.has(String(n.notificationId))).length,
    [items, readIds]
  );

  const visibleItems = useMemo(() => {
    if (filter === 'UNREAD') {
      return items.filter((n) => !readIds.has(String(n.notificationId)));
    }
    return items;
  }, [items, readIds, filter]);

  const handleSelectItem = (item) => {
    const updated = markNotificationRead(item.notificationId);
    setReadIds(new Set(updated));
    const remainingUnread = items.filter((n) => !updated.has(String(n.notificationId))).length;
    onUnreadChange?.(remainingUnread);
  };

  const handleMarkAllRead = () => {
    const allIds = items.map((n) => n.notificationId);
    const updated = markAllNotificationsRead(allIds);
    setReadIds(new Set(updated));
    onUnreadChange?.(0);
  };

  return (
    <div className={`flex flex-col gap-3 ${compact ? '' : 'mx-auto max-w-2xl'}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="inline-flex rounded-lg bg-slate-100 p-1 text-xs font-medium">
          <button
            type="button"
            onClick={() => setFilter('ALL')}
            className={`rounded-md px-2.5 py-1 transition ${
              filter === 'ALL'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('UNREAD')}
            className={`rounded-md px-2.5 py-1 transition ${
              filter === 'UNREAD'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Unread ({unreadCount})
          </button>
        </div>

        <div className="flex items-center gap-2">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={handleMarkAllRead}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-primary-700 hover:bg-primary-50"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Mark all read
            </button>
          )}
          <button
            type="button"
            onClick={handleRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            aria-label="Refresh notifications"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {loading && items.length === 0 ? (
        <div className="space-y-2.5 py-2">
          {[1, 2, 3].map((idx) => (
            <div key={idx} className="h-24 animate-pulse rounded-xl bg-slate-100" />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <p className="font-medium">Unable to load notifications</p>
          <p className="mt-1 text-xs text-rose-700">{error}</p>
          <button
            type="button"
            onClick={handleRefresh}
            className="mt-3 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-700"
          >
            Try Again
          </button>
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 py-10 text-center">
          <Bell className="mb-2 h-7 w-7 text-slate-300" />
          <p className="text-sm font-medium text-slate-700">
            {filter === 'UNREAD' ? 'No unread alerts' : 'No notifications yet'}
          </p>
          <p className="mt-1 max-w-xs text-xs text-slate-500">
            Relief period assignments and timetable updates will appear here.
          </p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {visibleItems.map((item) => {
            const isUnread = !readIds.has(String(item.notificationId));
            return (
              <li key={item.notificationId}>
                <button
                  type="button"
                  onClick={() => handleSelectItem(item)}
                  className={`w-full rounded-xl border p-3.5 text-left transition ${
                    isUnread
                      ? 'border-primary-200 bg-primary-50/40 hover:bg-primary-50/70'
                      : 'border-slate-100 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {isUnread && (
                        <span
                          className="h-2 w-2 shrink-0 rounded-full bg-primary-600"
                          aria-label="Unread"
                        />
                      )}
                      <span className="text-sm font-semibold text-slate-900">{item.title}</span>
                    </div>
                    <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                      {item.status || 'ALERT'}
                    </span>
                  </div>

                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{item.message}</p>

                  <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      Period {item.period} · {formatShortDate(item.date)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <BookOpen className="h-3 w-3" />
                      {item.className}
                    </span>
                    {item.absentTeacher && (
                      <span className="inline-flex items-center gap-1">
                        <UserCheck className="h-3 w-3" />
                        Covering: {item.absentTeacher}
                      </span>
                    )}
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}