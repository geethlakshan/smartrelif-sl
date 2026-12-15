// SRSL-103 / SRSL-84: the page behind the bell icon (route: /notifications).
import { useOutletContext } from 'react-router-dom';
import PageHeader from '../../components/layout/PageHeader';
import NotificationInbox from './NotificationInbox';

export default function NotificationsPage() {
  // AppLayout runs useNotifications() once and shares the result with every
  // page through <Outlet context={...} />. That keeps the bell badge and this
  // list in sync, and means only ONE 30-second timer is running.
  const notifications = useOutletContext();

  return (
    <>
      <PageHeader
        breadcrumb={['School Portal', 'Notifications']}
        title="Notifications"
        description="Relief duty alerts. This list refreshes automatically every 30 seconds."
      />
      <NotificationInbox
        items={notifications.items}
        readIds={notifications.readIds}
        unreadCount={notifications.unreadCount}
        loading={notifications.loading}
        error={notifications.error}
        onRefresh={notifications.refresh}
        onMarkRead={notifications.markRead}
        onMarkAllRead={notifications.markAllRead}
        canRespond={notifications.user?.role === 'TEACHER'}
      />
    </>
  );
}
