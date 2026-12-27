// The home page through the real routes: every card loads on its own and leads to where the work is done.
import {
  formatMoney,
  isoDateOf,
  monthOf,
  strings,
  type Announcement,
  type AppNotification,
  type BillItem,
  type IssueReport,
  type Meter,
  type Vote,
} from '@qvorum/shared';
import { act, fireEvent, waitFor } from '@testing-library/react-native';
import { renderRouter, screen, testRouter } from 'expo-router/testing-library';
import { AppState } from 'react-native';
import { tokenStore } from '@/lib/api';
import { resident } from '@/test/fixtures';
import { respondEmptyHome } from '@/test/home';
import { live } from '@/test/live';
import { requests, respond } from '@/test/server';

const t = strings.home;
const nav = strings.residentNav;
const DAY = 24 * 60 * 60 * 1000;
const inDays = (n: number) => new Date(Date.now() + n * DAY);
const thisMonth = monthOf(new Date());

const bill = {
  id: 1,
  month: '2026-11',
  total: 97517,
  dueDate: isoDateOf(inDays(-3)),
  status: 'UNPAID',
  lines: [],
} as unknown as BillItem;
const cold = { id: 3, type: 'COLD_WATER', serialNumber: 'CW-1', lastReading: null } as Meter;
const hot = { id: 4, type: 'HOT_WATER', serialNumber: 'HW-1', lastReading: { month: thisMonth } } as Meter;
const vote: Vote = {
  id: 5,
  title: 'Repainting the staircase',
  description: '',
  options: [],
  deadline: inDays(10).toISOString(),
  validationThreshold: 50,
  status: 'ACTIVE',
  myOptionId: null,
};
const voted: Vote = { ...vote, id: 6, title: 'Bicycle parking', myOptionId: 1 };
const notice = { id: 7, title: 'Water shut off', type: 'PLANNED_WORK', read: false } as Announcement;
const issue = { id: 8, category: 'PLUMBING', description: 'A leak.', status: 'IN_PROGRESS' } as IssueReport;

const BILLS = 'GET /apartments/2/bills';
const METERS = 'GET /apartments/2/meters';
const VOTES = 'GET /votes';

const openHome = () => renderRouter('./src/app', { initialUrl: '/' });
const press = async (role: 'button' | 'link', name: string | RegExp) =>
  fireEvent.press(await screen.findByRole(role, { name }));
const asked = (route: string) => requests.filter((r) => r.route === route).length;

beforeEach(() => {
  tokenStore.set('jwt-1');
  respond('GET /auth/me', 200, resident);
  respondEmptyHome();
});

function respondFullHome() {
  respond(BILLS, 200, [bill]);
  respond(METERS, 200, [cold, hot]);
  respond(VOTES, 200, [vote, voted]);
  respond('GET /announcements', 200, [notice, { ...notice, id: 9, title: 'Old news', read: true }]);
  respond('GET /issues?mine=true', 200, [issue, { ...issue, id: 10, description: 'Fixed.', status: 'RESOLVED' }]);
}

it('greets the resident and shows only what needs attention', async () => {
  respondFullHome();
  await openHome();
  expect(await screen.findByText(t.welcome(resident.firstName))).toBeTruthy();
  expect(await screen.findByText(formatMoney(bill.total))).toBeTruthy();
  expect(screen.getByText(t.overdue)).toBeTruthy();
  expect(await screen.findByRole('link', { name: /^Cold water/ })).toBeTruthy();
  expect(screen.queryByRole('link', { name: /^Hot water/ })).toBeNull(); // already read this month
  expect(await screen.findByText(t.votesToCast(1))).toBeTruthy();
  expect(await screen.findByText(t.unreadNotices(1))).toBeTruthy();
  expect(await screen.findByText(strings.issues.statuses.IN_PROGRESS)).toBeTruthy();
  for (const done of ['Bicycle parking', 'Old news', 'Fixed.']) expect(screen.queryByText(done)).toBeNull();
});

it.each([
  ['button', strings.pay.payFor('November 2026'), '/bills/2026-11/pay'],
  ['link', /^Cold water/, '/meters/3'],
  ['link', /^Repainting/, '/votes/5'],
  ['link', /^Water shut off/, '/notices/7'],
  ['link', /^Plumbing/, '/issues/8'],
  ['button', strings.issues.report, '/issues/new'],
  ['link', nav.meters, '/meters'],
  ['link', nav.bills, '/bills'],
] as const)('opens from the %s "%s" the page %s', async (role, name, path) => {
  respondFullHome();
  respond('GET /announcements/7', 200, notice);
  respond('GET /issues/8', 200, { ...issue, history: [], photoUrl: null, serviceCompany: null });
  respond('GET /apartments/2/meters/3/readings', 200, []);
  await openHome();
  await press(role, name);
  expect(screen).toHavePathname(path);
});

it('says so when nothing is waiting', async () => {
  respond(BILLS, 200, [{ ...bill, status: 'PAID' }]);
  respond(METERS, 200, [hot]);
  await openHome();
  expect(await screen.findByText(t.allPaid)).toBeTruthy();
  expect(await screen.findByText(/^You sent all the readings/)).toBeTruthy();
  for (const text of [t.noVotesToCast, t.noUnreadNotices, t.noOpenIssues]) {
    expect(await screen.findByText(text)).toBeTruthy();
  }
});

it('shows an error only on the card that failed, and can try it again', async () => {
  respondFullHome();
  respond(VOTES, 'offline');
  await openHome();
  expect(await screen.findByText(strings.auth.networkError)).toBeTruthy();
  expect(await screen.findByText(formatMoney(bill.total))).toBeTruthy();
  expect(screen.queryByText(t.noVotesToCast)).toBeNull();
  respond(VOTES, 200, [vote]);
  await press('button', strings.mobile.tryAgain);
  expect(await screen.findByText(t.votesToCast(1))).toBeTruthy();
});

it('explains the missing data of an account without an apartment', async () => {
  respond('GET /auth/me', 200, { ...resident, apartmentId: null });
  respond(VOTES, 200, [vote]);
  await openHome();
  expect(await screen.findByText(strings.bills.noApartment)).toBeTruthy();
  expect(await screen.findByText(strings.meters.noApartment)).toBeTruthy();
  expect(await screen.findByText(t.noVotesToCast)).toBeTruthy();
  expect(asked(BILLS)).toBe(0);
});

describe('loads again', () => {
  const newVote: AppNotification = {
    id: 1,
    type: 'NEW_VOTE',
    title: 'New vote',
    message: 'Please vote',
    referenceId: 5,
    createdAt: '2026-12-27T08:00:00Z',
    read: false,
  };

  it('when a live notification arrives, but not when it is dismissed', async () => {
    await openHome();
    await screen.findByText(t.noVotesToCast);
    respond(VOTES, 200, [vote]);
    await act(async () => live.handlers?.onNotification(newVote));
    expect(await screen.findByText(t.votesToCast(1))).toBeTruthy();
    const before = asked(VOTES);
    await press('button', strings.notifications.dismiss);
    await waitFor(() => expect(screen.queryByText(newVote.message)).toBeNull());
    expect(asked(VOTES)).toBe(before);
  });

  it('when the resident comes back from another page, not while it is open', async () => {
    respondFullHome();
    respond('GET /issues/8', 200, { ...issue, history: [], photoUrl: null, serviceCompany: null });
    await openHome();
    await press('link', /^Plumbing/);
    const before = asked(VOTES);
    await act(async () => live.handlers?.onNotification(newVote));
    expect(asked(VOTES)).toBe(before);
    respond(VOTES, 200, []);
    await testRouter.back();
    expect(await screen.findByText(t.noVotesToCast)).toBeTruthy();
  });

  it('when it is pulled down', async () => {
    await openHome();
    await screen.findByText(t.noVotesToCast);
    respondFullHome();
    const scroll = screen.container.queryAll((n) => Boolean(n.props.refreshControl))[0];
    await act(async () => scroll.props.refreshControl.props.onRefresh());
    expect(await screen.findByText(t.votesToCast(1))).toBeTruthy();
    expect(screen.getByText(formatMoney(bill.total))).toBeTruthy();
  });

  it('when the app comes back on screen', async () => {
    const listen = jest.spyOn(AppState, 'addEventListener');
    await openHome();
    await screen.findByText(t.noVotesToCast);
    respond(VOTES, 200, [vote]);
    await act(async () => listen.mock.calls.forEach(([, onChange]) => onChange('active')));
    expect(await screen.findByText(t.votesToCast(1))).toBeTruthy();
    listen.mockRestore();
  });
});
