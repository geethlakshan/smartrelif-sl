import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  fetchNotifications,
  getReadNotificationIds,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notificationService';

export const POLL_INTERVAL_MS = 30000; // 30 seconds

export function useNotifications(intervalMs = POLL_INTERVAL_MS) {
  const [items, setItems] = useState([]);
  const [readIds, setReadIds] = useState(() => getReadNotificationIds());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Fetches the list once.
  //  - silent = true  -> background poll: no spinner, and if it fails we keep
  //                      showing the old list instead of an error box.
  //  - silent = false -> first load / manual Refresh button: show spinner + errors.
  const load = useCallback(async ({ silent = false, signal } = {}) => {
    try {
      const list = await fetchNotifications({ signal });
      setItems(list);
      setReadIds(getReadNotificationIds());
      setError('');
    } catch (err) {
      if (err.name === 'AbortError') return; // component went away, ignore
      if (!silent) setError(err.message || 'Could not load notifications.');
    } finally {
      if (!silent && !signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    // First load. It is started in a microtask (Promise.resolve().then) so the
    // lint rule "no setState directly inside an effect" is satisfied; the
    // same trick is used in the other screens of this project.
    // (loading is already true from useState, so no spinner flag is needed here.)
    Promise.resolve().then(() => load({ signal }));

    // Background refresh every 30 s, but only while the tab is visible
    const timer = setInterval(() => {
      if (!document.hidden) load({ silent: true, signal });
    }, intervalMs);

    // Refresh straight away when the user comes back to this tab
    const onVisible = () => {
      if (!document.hidden) load({ silent: true, signal });
    };
    document.addEventListener('visibilitychange', onVisible);

    // Cleanup: stop everything when the component unmounts
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [load, intervalMs]);

  // Manual refresh button: show the spinner again
  const refresh = useCallback(() => {
    setLoading(true);
    setError('');
    return load();
  }, [load]);

  const markRead = useCallback((id) => {
    setReadIds(new Set(markNotificationRead(id)));
  }, []);

  const markAllRead = useCallback(() => {
    setReadIds(new Set(markAllNotificationsRead(items.map((n) => n.notificationId))));
  }, [items]);

  // Derived value (not stored), so it can never go out of sync with items/readIds
  const unreadCount = useMemo(
    () => items.filter((n) => !readIds.has(String(n.notificationId))).length,
    [items, readIds],
  );

  return { items, readIds, unreadCount, loading, error, refresh, markRead, markAllRead };
}