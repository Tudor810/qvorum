// UC4 through the real routes. The live connection is played by test/live.ts.
import { strings, type AppNotification } from '@qvorum/shared';
import { act, fireEvent, waitFor } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';
import { AppState, type AppStateStatus } from 'react-native';
import { tokenStore } from '@/lib/api';
import { resident } from '@/test/fixtures';
import { live } from '@/test/live';
import { requests, respond } from '@/test/server';

const t = strings.notifications;
const notice: AppNotification = {
  id: 1,
  type: 'NEW_ANNOUNCEMENT',
  title: 'New announcement',
  message: 'Water shut off',
  referenceId: 7,
  createdAt: '2026-12-20T08:00:00Z',
  read: false,
};
const bill: AppNotification = {
  ...notice,
  id: 2,
  type: 'DUE_DATE',
  title: 'Bill due soon',
  message: 'RON 120.00',
  createdAt: '2026-12-21T08:00:00Z',
};
const decision: AppNotification = { ...notice, id: 3, type: 'APPROVAL_RESULT', title: 'Decision', message: 'Approved.' };

const open = (initialUrl: string) => renderRouter('./src/app', { initialUrl });
const press = async (role: 'button' | 'link', name: string | RegExp) =>
  fireEvent.press(await screen.findByRole(role, { name }));
const sent = (route: string) => requests.filter((r) => r.route === route).length;
const receive = async (notification: AppNotification) => {
  await waitFor(() => expect(live.handlers).not.toBeNull());
  await act(async () => live.handlers?.onNotification(notification));
};

beforeEach(() => {
  tokenStore.set('jwt-1');
  respond('GET /auth/me', 200, resident);
  respond('GET /announcements/7', 404, { message: strings.noticeBoard.notFound });
  respond('PUT /notifications/1/read', 204);
  respond('PUT /notifications/2/read', 204);
});

describe('list', () => {
  beforeEach(() => respond('GET /notifications', 200, [notice, bill]));

  it('shows them newest first and counts the unread ones on the More page', async () => {
    await open('/notifications');
    await screen.findByRole('link', { name: /Bill due soon/ });
    const names = screen.getAllByRole('link').map((l) => String(l.props.accessibilityLabel));
    const ours = names.filter((n) => n.startsWith(t.unread));
    expect(ours).toEqual([
      `${t.unread}: Bill due soon. RON 120.00`,
      `${t.unread}: New announcement. Water shut off`,
    ]);
  });

  it('shows the count on the More page', async () => {
    await open('/more');
    expect(await screen.findByText(t.unreadCount(2))).toBeTruthy();
  });

  it('opens the item and marks the notification as read', async () => {
    await open('/notifications');
    await press('link', /New announcement/);
    expect(screen).toHavePathname('/notices/7');
    expect(sent('PUT /notifications/1/read')).toBe(1);
  });

  it('goes back to a tab instead of opening it twice', async () => {
    await open('/notifications');
    await press('link', /Bill due soon/);
    expect(screen).toHavePathname('/bills');
  });

  it('stays unread when the server refuses', async () => {
    respond('GET /notifications', 200, [decision]);
    respond('PUT /notifications/3/read', 500);
    await open('/notifications');
    await press('button', t.markRead);
    await waitFor(() => expect(sent('PUT /notifications/3/read')).toBe(1));
    expect(await screen.findByRole('button', { name: t.markRead })).toBeTruthy();
  });

  it('marks all as read', async () => {
    respond('PUT /notifications/read-all', 204);
    await open('/notifications');
    await press('button', t.markAllRead);
    await waitFor(() => expect(screen.queryByText(t.unread)).toBeNull());
    expect(screen.queryByRole('button', { name: t.markAllRead })).toBeNull();
  });

  it('shows the empty list', async () => {
    respond('GET /notifications', 200, []);
    await open('/notifications');
    expect(await screen.findByText(t.empty)).toBeTruthy();
  });

  it('explains an error and can try again', async () => {
    respond('GET /notifications', 'offline');
    await open('/notifications');
    expect(await screen.findByText(strings.auth.networkError)).toBeTruthy();
    respond('GET /notifications', 200, [bill]);
    await press('button', strings.mobile.tryAgain);
    expect(await screen.findByRole('link', { name: /Bill due soon/ })).toBeTruthy();
  });
});

describe('live', () => {
  it('shows a banner on any page, counts it, and opens the item', async () => {
    await open('/more');
    await receive(notice);
    expect(await screen.findByText(notice.message)).toBeTruthy();
    expect(screen.getByText(t.unreadCount(1))).toBeTruthy();
    await press('button', t.open);
    expect(screen).toHavePathname('/notices/7');
    await waitFor(() => expect(screen.queryByText(notice.message)).toBeNull());
    expect(sent('PUT /notifications/1/read')).toBe(1);
  });

  it('can be dismissed and then stays unread', async () => {
    await open('/more');
    await receive(notice);
    await press('button', t.dismiss);
    await waitFor(() => expect(screen.queryByText(notice.message)).toBeNull());
    expect(screen.getByText(t.unreadCount(1))).toBeTruthy();
    expect(sent('PUT /notifications/1/read')).toBe(0);
  });

  it('goes to the login page when the session was ended elsewhere', async () => {
    await open('/more');
    await waitFor(() => expect(live.handlers).not.toBeNull());
    respond('GET /auth/me', 401);
    await act(async () => live.handlers?.onSessionEnded());
    expect(await screen.findByRole('button', { name: strings.auth.logIn })).toBeTruthy();
    expect(live.handlers).toBeNull();
  });

  it('disconnects in the background; back on screen it connects and loads what was missed', async () => {
    let change: (state: AppStateStatus) => void = () => {};
    const spy = jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
      change = listener as typeof change;
      return { remove: () => {} } as ReturnType<typeof AppState.addEventListener>;
    });
    await open('/more');
    await waitFor(() => expect(live.connections).toBe(1));
    await act(async () => change('background'));
    expect(live.handlers).toBeNull();
    respond('GET /notifications', 200, [notice]);
    await act(async () => change('active'));
    expect(live.connections).toBe(2);
    expect(await screen.findByText(t.unreadCount(1))).toBeTruthy();
    spy.mockRestore();
  });
});
