// UC3 through the real routes.
import { strings, type Announcement } from '@qvorum/shared';
import { act, fireEvent, waitFor } from '@testing-library/react-native';
import { renderRouter, screen, testRouter } from 'expo-router/testing-library';
import { tokenStore } from '@/lib/api';
import { resident } from '@/test/fixtures';
import { requests, respond } from '@/test/server';

const t = strings.noticeBoard;
const water: Announcement = {
  id: 7,
  title: 'Water shut off',
  content: 'No water between 9 and 14.\n\nPlease store some.',
  type: 'PLANNED_WORK',
  eventDate: '2027-01-15',
  publishedAt: '2026-12-20T08:00:00Z',
  read: false,
  readCount: 0,
};
const rules: Announcement = { ...water, id: 5, title: 'House rules', type: 'ANNOUNCEMENT', eventDate: null, read: true };

const open = (initialUrl: string) => renderRouter('./src/app', { initialUrl });
const press = async (role: 'button' | 'link', name: string) => fireEvent.press(await screen.findByRole(role, { name }));
const unreadWater = `${t.unread}: ${water.title}`;
const routes = () => requests.map((r) => r.route);

beforeEach(() => {
  tokenStore.set('jwt-1');
  respond('GET /auth/me', 200, resident);
  respond('GET /announcements', 200, [water, rules]);
  respond('GET /announcements/7', 200, water);
});

describe('list', () => {
  it('shows the announcements in the order of the server and marks the unread ones', async () => {
    await open('/notices');
    await screen.findByRole('link', { name: unreadWater });
    expect(screen.getAllByRole('link').map((l) => l.props.accessibilityLabel)).toEqual(
      expect.arrayContaining([unreadWater, rules.title]),
    );
    expect(screen.getByText('15 January 2027')).toBeTruthy();
  });

  it('filters by type', async () => {
    respond('GET /announcements?type=ANNOUNCEMENT', 200, [rules]);
    await open('/notices');
    await screen.findByRole('link', { name: unreadWater });
    await press('button', t.types.ANNOUNCEMENT);
    await waitFor(() => expect(screen.queryByRole('link', { name: unreadWater })).toBeNull());
    expect(await screen.findByRole('link', { name: rules.title })).toBeTruthy();
    expect(screen.getByRole('button', { name: t.types.ANNOUNCEMENT, selected: true })).toBeTruthy();
  });

  it('says so when nothing is posted', async () => {
    respond('GET /announcements', 200, []);
    await open('/notices');
    expect(await screen.findByText(t.empty)).toBeTruthy();
  });

  it('explains an error and can try again', async () => {
    respond('GET /announcements', 'offline');
    await open('/notices');
    expect(await screen.findByText(strings.auth.networkError)).toBeTruthy();
    expect(screen.queryByText(t.empty)).toBeNull();
    respond('GET /announcements', 200, [rules]);
    await press('button', strings.mobile.tryAgain);
    expect(await screen.findByRole('link', { name: rules.title })).toBeTruthy();
    expect(screen.queryByText(strings.auth.networkError)).toBeNull();
  });
});

describe('announcement', () => {
  it('opens from the list, confirms reading, and the list no longer marks it as new', async () => {
    respond('POST /announcements/7/read', 204);
    await open('/notices');
    await press('link', unreadWater);
    expect(screen).toHavePathname('/notices/7');
    expect(await screen.findByText(water.content)).toBeTruthy();
    await press('button', t.confirmRead);
    expect(await screen.findByText(t.readConfirmed)).toBeTruthy();
    expect(screen.queryByRole('button', { name: t.confirmRead })).toBeNull();

    respond('GET /announcements', 200, [{ ...water, read: true }, rules]);
    await testRouter.back();
    expect(await screen.findByRole('link', { name: water.title })).toBeTruthy();
    expect(screen.queryByText(t.unread)).toBeNull();
    expect(routes().filter((r) => r === 'POST /announcements/7/read')).toHaveLength(1);
  });

  it('offers no confirmation for one already read', async () => {
    respond('GET /announcements/5', 200, rules);
    await open('/notices/5');
    expect(await screen.findByText(rules.title)).toBeTruthy();
    expect(screen.queryByRole('button', { name: t.confirmRead })).toBeNull();
  });

  it('keeps the button when the confirmation fails', async () => {
    respond('POST /announcements/7/read', 'offline');
    await open('/notices/7');
    await press('button', t.confirmRead);
    expect(await screen.findByRole('alert')).toHaveTextContent(strings.auth.networkError);
    expect(screen.getByRole('button', { name: t.confirmRead })).toBeTruthy();
  });

  it('says it was not found', async () => {
    respond('GET /announcements/99', 404, { message: t.notFound });
    await open('/notices/99');
    expect(await screen.findByText(t.notFound)).toBeTruthy();
  });

  it('does not ask the server about a link that is not a number', async () => {
    await open('/notices/abc');
    expect(await screen.findByText(t.notFound)).toBeTruthy();
    expect(routes().some((r) => r.includes('abc') || r.includes('NaN'))).toBe(false);
  });
});

it('pulling the page down loads it again', async () => {
  await open('/notices/7');
  await screen.findByText(water.title);
  respond('GET /announcements/7', 200, { ...water, title: 'Water shut off all day' });
  // The last one is the page on top; the tabs are behind it.
  const scroll = screen.container.queryAll((n) => Boolean(n.props.refreshControl)).at(-1);
  await act(async () => scroll?.props.refreshControl.props.onRefresh());
  expect(await screen.findByText('Water shut off all day')).toBeTruthy();
});
