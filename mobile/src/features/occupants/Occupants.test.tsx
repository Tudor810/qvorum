// UC6 through the real routes. The rules themselves are tested in web/src/features/occupants/utils.
import { addMonths, formatMonth, monthOf, strings, type OccupancyDeclaration } from '@qvorum/shared';
import { fireEvent } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';
import { tokenStore } from '@/lib/api';
import { resident } from '@/test/fixtures';
import { requests, respond } from '@/test/server';

const t = strings.occupants;
const GET = 'GET /apartments/2/occupancy';
const PUT = 'PUT /apartments/2/occupancy';
const three: OccupancyDeclaration = {
  apartmentId: 2,
  occupants: 3,
  validFrom: '2026-09-01',
  declaredAt: '2026-08-20T08:00:00Z',
};
const thisMonth = monthOf(new Date());
const nextMonth = addMonths(thisMonth, 1);

const openPage = () => renderRouter('./src/app', { initialUrl: '/occupants' });
const press = async (name: string) => fireEvent.press(await screen.findByRole('button', { name }));
const typeCount = async (text: string) => fireEvent.changeText(await screen.findByLabelText(t.count), text);
const sent = () => requests.filter((r) => r.route === PUT).map((r) => r.body);

beforeEach(() => {
  tokenStore.set('jwt-1');
  respond('GET /auth/me', 200, resident);
  respond(GET, 200, three);
});

it('shows the current declaration and fills the form with it', async () => {
  await openPage();
  expect(await screen.findByText(t.people(3))).toBeTruthy();
  expect(screen.getByText(/since September 2026/)).toBeTruthy();
  expect(screen.getByLabelText(t.count).props.value).toBe('3');
  expect(screen.getByText(formatMonth(thisMonth))).toBeTruthy();
});

it('saves a change for another month and shows it as the current one', async () => {
  respond(PUT, 200, { ...three, occupants: 0, validFrom: `${nextMonth}-01` });
  await openPage();
  await typeCount('0');
  await press(strings.calendar.next);
  await press(t.submit);
  expect(await screen.findByText(t.saved)).toBeTruthy();
  expect(sent()).toEqual([{ occupants: 0, validFrom: `${nextMonth}-01` }]);
  expect(screen.getByText(t.people(0))).toBeTruthy();
});

it('checks the number before sending', async () => {
  await openPage();
  await typeCount('');
  await press(t.submit);
  expect(await screen.findByText(t.countRequired)).toBeTruthy();
  await typeCount('2,5');
  await press(t.submit);
  expect(await screen.findByText(t.countInvalid)).toBeTruthy();
  expect(sent()).toEqual([]);
});

it.each([
  [409, { message: 'This month is already billed.' }, 'This month is already billed.'],
  [400, { message: 'Check.', fields: { validFrom: 'Choose another month.' } }, 'Choose another month.'],
  [400, { message: 'The number is wrong.' }, 'The number is wrong.'],
])('explains the answer %s and keeps the current declaration', async (status, body, message) => {
  respond(PUT, status, body);
  await openPage();
  await typeCount('2');
  await press(strings.calendar.previous);
  await press(t.submit);
  expect(await screen.findByText(message)).toBeTruthy();
  expect(screen.getByText(t.people(3))).toBeTruthy();
  expect(sent()).toEqual([{ occupants: 2, validFrom: `${addMonths(thisMonth, -1)}-01` }]);
});

it('lets the first declaration be made when there is none yet (404)', async () => {
  respond(GET, 404, { message: 'The number of occupants was not declared yet.' });
  await openPage();
  expect(await screen.findByText(t.none)).toBeTruthy();
  expect(screen.getByLabelText(t.count).props.value).toBe('');
});

it('can try again when the declaration could not be loaded', async () => {
  respond(GET, 'offline');
  await openPage();
  expect(await screen.findByText(strings.auth.networkError)).toBeTruthy();
  expect(screen.queryByLabelText(t.count)).toBeNull();
  respond(GET, 200, three);
  await press(strings.mobile.tryAgain);
  expect(await screen.findByText(t.people(3))).toBeTruthy();
});

it('explains that an account without an apartment has nothing to declare', async () => {
  respond('GET /auth/me', 200, { ...resident, apartmentId: null });
  await openPage();
  expect(await screen.findByText(t.noApartment)).toBeTruthy();
  expect(screen.queryByLabelText(t.count)).toBeNull();
});
