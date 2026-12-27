// UC8 through the real routes. Stripe's card sheet is played by a fake openCardSheet().
import { strings, type BillItem, type Payment } from '@qvorum/shared';
import { fireEvent } from '@testing-library/react-native';
import { renderRouter, screen, testRouter } from 'expo-router/testing-library';
import { tokenStore } from '@/lib/api';
import { resident } from '@/test/fixtures';
import { requests, respond } from '@/test/server';
import { openCardSheet } from './api/cardSheet';

jest.mock('./api/cardSheet', () => ({ cardPaymentsProblem: null, openCardSheet: jest.fn() }));

const t = strings.pay;
const sheet = jest.mocked(openCardSheet);
const november: BillItem = {
  id: 11,
  billId: 5,
  month: '2026-11',
  apartmentId: 2,
  apartmentNumber: '14',
  lines: [],
  arrears: 10000,
  penalties: 0,
  total: 17800,
  dueDate: '2026-12-25',
  status: 'UNPAID',
};
const october: BillItem = { ...november, id: 10, month: '2026-10', arrears: 0, total: 10000 };
const paid: Payment = {
  id: 9,
  billItemId: 11,
  month: '2026-11',
  amount: 17800,
  method: 'CARD',
  status: 'SUCCEEDED',
  receiptNumber: 'R-9',
  paidAt: '2026-12-27T10:00:00Z',
};
const START = 'POST /payments/online';
const CONFIRM = 'POST /payments/9/confirm';

const open = (initialUrl: string) => renderRouter('./src/app', { initialUrl });
const press = async (name: string) => fireEvent.press(await screen.findByRole('button', { name }));
const sent = (route: string) => requests.filter((r) => r.route === route);

beforeEach(() => {
  sheet.mockReset().mockResolvedValue({ name: 'DONE', cardError: null });
  tokenStore.set('jwt-1');
  respond('GET /auth/me', 200, resident);
  respond('GET /apartments/2/bills', 200, [november, october]);
  respond('GET /apartments/2/bills/2026-10', 200, october);
  respond('GET /apartments/2/bills/2026-11', 200, november);
  respond(START, 201, { paymentId: 9, clientSecret: 'secret-9', amount: 17800 });
  respond(CONFIRM, 200, paid);
});

it('pays the newest bill and opens the receipt; back from it is the bill', async () => {
  respond('GET /payments/9/receipt', 200, {
    ...paid,
    associationName: 'Block 12',
    fiscalCode: '1',
    apartmentNumber: '14',
    payerName: 'Ana Popescu',
  });
  await open('/bills/2026-11');
  await press(t.payFor('November 2026'));
  expect(screen).toHavePathname('/bills/2026-11/pay');
  expect(await screen.findByText(t.coversOlder)).toBeTruthy();
  await press(t.continue);
  expect(await screen.findByText(/^Payment successful.*178\.00/)).toBeTruthy();
  expect(sent(START)[0].body).toEqual({ billItemId: 11 });
  expect(sheet).toHaveBeenCalledWith('secret-9');

  await press(t.viewReceipt);
  expect(screen).toHavePathname('/bills/payments/9');
  expect(await screen.findByText('Ana Popescu')).toBeTruthy();
  await testRouter.back();
  expect(screen).toHavePathname('/bills/2026-11');
});

it('leads from an older unpaid bill to the one that includes it', async () => {
  await open('/bills/2026-10');
  await press(t.includedIn('November 2026'));
  expect(screen).toHavePathname('/bills/2026-11');
});

it('goes back to the amount when the card sheet is closed, without asking for a result', async () => {
  sheet.mockResolvedValue({ name: 'CLOSED' });
  await open('/bills/2026-11/pay');
  await press(t.continue);
  expect(await screen.findByRole('button', { name: t.continue, busy: false })).toBeTruthy();
  expect(sent(CONFIRM)).toHaveLength(0);
});

it('explains a refused payment and allows another try', async () => {
  sheet.mockResolvedValue({ name: 'DONE', cardError: 'Your card was declined.' });
  respond(CONFIRM, 200, { ...paid, status: 'FAILED', receiptNumber: null, paidAt: null });
  await open('/bills/2026-11/pay');
  await press(t.continue);
  expect(await screen.findByText(`Your card was declined. ${t.failed}`)).toBeTruthy();
  await press(t.tryAgain);
  expect(await screen.findByRole('button', { name: t.continue })).toBeTruthy();
});

it('offers only a new check while the result is not known', async () => {
  respond(CONFIRM, 502, { message: 'Online payments are not available right now.' });
  await open('/bills/2026-11/pay');
  await press(t.continue);
  expect(await screen.findByText(t.unconfirmed)).toBeTruthy();
  expect(screen.queryByRole('button', { name: t.continue })).toBeNull();
  respond(CONFIRM, 200, { ...paid, status: 'PENDING', receiptNumber: null, paidAt: null });
  await press(t.checkAgain);
  expect(await screen.findByText(t.pending)).toBeTruthy();
  respond(CONFIRM, 200, paid);
  await press(t.checkAgain);
  expect(await screen.findByText(/^Payment successful/)).toBeTruthy();
  expect(sent(START)).toHaveLength(1);
});

it.each([
  [409, 'This bill is already paid.'],
  [502, 'Online payments are not available right now.'],
])('explains why the payment could not start (%s)', async (status, message) => {
  respond(START, status, { message });
  await open('/bills/2026-11/pay');
  await press(t.continue);
  expect(await screen.findByText(message)).toBeTruthy();
  expect(sheet).not.toHaveBeenCalled();
});

it('explains that the card sheet could not be opened', async () => {
  sheet.mockResolvedValue({ name: 'NOT_OPENED' });
  await open('/bills/2026-11/pay');
  await press(t.continue);
  expect(await screen.findByText(strings.mobile.cardSheetFailed)).toBeTruthy();
});

it('does not offer to pay a paid bill or a missing one', async () => {
  respond('GET /apartments/2/bills', 200, [{ ...november, status: 'PAID' }]);
  await open('/bills/2026-11/pay');
  expect(await screen.findByText(t.alreadyPaid)).toBeTruthy();
  await open('/bills/2020-01/pay');
  expect(await screen.findByText(t.billNotFound)).toBeTruthy();
  expect(screen.queryByRole('button', { name: t.continue })).toBeNull();
});
