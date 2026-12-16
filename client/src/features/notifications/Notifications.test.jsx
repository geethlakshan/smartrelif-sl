// client/src/features/notifications/Notifications.test.jsx
// Automated tests for SRSL-103 (inbox UI) and SRSL-84 (30-second polling).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, renderHook, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import AppLayout from '../../components/layout/AppLayout';
import NotificationsPage from './NotificationsPage';
import NotificationInbox from './NotificationInbox';
import { useNotifications } from '../../hooks/useNotifications';
import * as notificationService from '../../services/notificationService';

// Fake notifications, in the same shape the server returns
const SAMPLE = [
  { notificationId: 1, status: 'ASSIGNED', title: 'Relief Duty: Grade 10B (Maths)', message: 'm1', period: 3, date: '2026-12-07T00:00:00.000Z', className: 'Grade 10B', absentTeacher: 'Mr. P' },
  { notificationId: 2, status: 'ASSIGNED', title: 'Relief Duty: Grade 8A (Science)', message: 'm2', period: 5, date: '2026-12-06T00:00:00.000Z', className: 'Grade 8A', absentTeacher: 'Mrs. F' },
];

// Renders the page inside AppLayout, exactly like the real app does
function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/notifications']}>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="notifications" element={<NotificationsPage />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

describe('Teacher notification inbox (SRSL-103)', () => {
  beforeEach(() => {
    localStorage.clear(); // forget "read" state from previous tests
    vi.restoreAllMocks();
    vi.spyOn(notificationService, 'fetchNotifications').mockResolvedValue(SAMPLE);
  });

  it('shows the alerts and an unread badge on the bell', async () => {
    renderPage();
    expect(await screen.findByText('Relief Duty: Grade 10B (Maths)')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Notifications (2 unread)' })).toBeInTheDocument();
  });

  it('opening an alert marks it read and lowers the badge', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByText('Relief Duty: Grade 10B (Maths)'));
    expect(screen.getByRole('link', { name: 'Notifications (1 unread)' })).toBeInTheDocument();
  });

  it('"Mark all read" clears the badge', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: /Mark all read/ }));
    expect(screen.getByRole('link', { name: 'Notifications' })).toBeInTheDocument();
  });

  it('shows an empty state when there are no notifications', async () => {
    notificationService.fetchNotifications.mockResolvedValue([]);
    renderPage();
    expect(await screen.findByText('No notifications yet')).toBeInTheDocument();
  });

  it('shows an error box with Try Again when loading fails', async () => {
    notificationService.fetchNotifications.mockRejectedValue(new Error('Cannot reach the server.'));
    renderPage();
    const box = await screen.findByText('Unable to load notifications');
    expect(within(box.parentElement).getByText('Cannot reach the server.')).toBeInTheDocument();
  });
});

describe('Teacher relief responses', () => {
  function renderRequest() {
    const onRefresh = vi.fn();
    const onMarkRead = vi.fn();
    const request = { ...SAMPLE[0], reliefId: 42, responseStatus: 'AWAITING_RESPONSE' };
    const submit = vi.spyOn(notificationService, 'respondToRelief').mockResolvedValue({ success: true });
    render(<NotificationInbox items={[request]} readIds={new Set()} unreadCount={1} canRespond
      onRefresh={onRefresh} onMarkRead={onMarkRead} onMarkAllRead={vi.fn()} />);
    return { submit, onRefresh, onMarkRead };
  }

  afterEach(() => vi.restoreAllMocks());

  it('accepts the selected duty and refreshes notifications', async () => {
    const user = userEvent.setup();
    const { submit, onRefresh, onMarkRead } = renderRequest();
    await user.click(screen.getByRole('button', { name: 'Accept', exact: true }));
    expect(await screen.findByText('Relief duty accepted.')).toBeInTheDocument();
    expect(submit).toHaveBeenCalledWith(42, 'ACCEPTED', null, '');
    expect(onRefresh).toHaveBeenCalledOnce();
    expect(onMarkRead).toHaveBeenCalledWith(1);
  });

  it('requires evidence and submits the written reason when rejecting a duty', async () => {
    const user = userEvent.setup();
    const { submit } = renderRequest();
    await user.click(screen.getByRole('button', { name: 'Reject', exact: true }));
    await user.type(screen.getByRole('textbox', { name: /Reason for rejection/ }), '  I am attending a school meeting.  ');
    await user.click(screen.getByRole('button', { name: 'Submit rejection' }));
    expect(submit).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('Choose one evidence file up to 5 MB.');
    const file = new File(['synthetic test evidence'], 'evidence.pdf', { type: 'application/pdf' });
    await user.upload(screen.getByLabelText('Evidence for rejection'), file);
    await user.click(screen.getByRole('button', { name: 'Submit rejection' }));
    expect(await screen.findByText('Relief duty rejected. Your admin can reassign it.')).toBeInTheDocument();
    expect(submit).toHaveBeenCalledWith(42, 'REJECTED', file, 'I am attending a school meeting.');
  });
});

describe('Real-time alerts by polling (SRSL-84)', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    // Fake clock: we can "wait" 30 seconds instantly
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
  afterEach(() => vi.useRealTimers());

  it('re-fetches every 30 seconds and picks up a new alert', async () => {
    const fetchSpy = vi.spyOn(notificationService, 'fetchNotifications')
      .mockResolvedValueOnce([SAMPLE[0]]) // first load: 1 alert
      .mockResolvedValue(SAMPLE);         // every later poll: 2 alerts

    const { result } = renderHook(() => useNotifications(30000));
    await act(async () => { await vi.advanceTimersByTimeAsync(10); });
    expect(result.current.items).toHaveLength(1);
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    await act(async () => { await vi.advanceTimersByTimeAsync(30000); });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(result.current.items).toHaveLength(2);
    expect(result.current.unreadCount).toBe(2);
  });

  it('keeps the old list when a background poll fails', async () => {
    vi.spyOn(notificationService, 'fetchNotifications')
      .mockResolvedValueOnce(SAMPLE)
      .mockRejectedValue(new Error('offline'));

    const { result } = renderHook(() => useNotifications(30000));
    await act(async () => { await vi.advanceTimersByTimeAsync(10); });
    await act(async () => { await vi.advanceTimersByTimeAsync(30000); });
    expect(result.current.items).toHaveLength(2); // old list is still shown
    expect(result.current.error).toBe('');        // and no error box appears
  });
});
