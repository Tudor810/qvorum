// UC7 through the real routes. The share menu and the print window are faked.
import { formatMonth, monthOf, strings, type BillItem, type Payment, type Receipt } from '@qvorum/shared';
import { fireEvent } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';
import { tokenStore } from '@/lib/api';
import { printHtml, shareCsv } from '@/lib/files';
import { resident } from '@/test/fixtures';
import { requests, respond } from '@/test/server';

jest.mock('@/lib/files', () => ({ shareCsv: jest.fn(async () => undefined), printHtml: jest.fn(async () => undefined) }));

const t = strings.bills;
const p = strings.payments;
const november: BillItem = {
  id: 11,
  billId: 5,
  month: '2026-11',
  apartmentId: 2,
  apartmentNumber: '14',
  lines: [
    { category: 'Cold water', splitMethod: 'CONSUMPTION', amount: 4550 },
    { category: 'Cleaning', splitMethod: 'SHARE', amount: 3000 },
  ],
  arrears: 10000,
  penalties: 250,
  total: 17800,
  dueDate: '2026-12-25',
  status: 'UNPAID',
};
const october: BillItem = { ...november, id: 10, month: '2026-10', arrears: 0, penalties: 0, total: 7550, status: 'PAID' };
const paid: Payment = {
  id: 7,
  billItemId: 10,
  month: '2026-10',
  amount: 7550,
  method: 'CASH',
  status: 'SUCCEEDED',
  receiptNumber: 'R-7',
  paidAt: '2026-11-17T10:15:00Z',
};
const failed: Payment = { ...paid, id: 6, method: 'CARD', status: 'FAILED', receiptNumber: null, paidAt: null };
const receipt: Receipt = {
  receiptNumber: 'R-7',
  associationName: 'Block <12> & Sons',
  fiscalCode: '123',
  apartmentNumber: '14',
  payerName: 'Ana Popescu',
  month: '2026-10',
  amount: 7550,
  method: 'CASH',
  paidAt: '2026-11-17T10:15:00Z',
};
const EXPORT = 'GET /apartments/2/payments/export';

const open = (initialUrl: string) => renderRouter('./src/app', { initialUrl });
const press = async (name: string) => fireEvent.press(await screen.findByRole('button', { name }));

beforeEach(() => {
  jest.mocked(shareCsv).mockClear();
  jest.mocked(printHtml).mockClear();
  tokenStore.set('jwt-1');
  respond('GET /auth/me', 200, resident);
  respond('GET /apartments/2/bills', 200, [november, october]);
  respond('GET /apartments/2/bills/2026-11', 200, november);
  respond('GET /apartments/2/bills/2026-10', 200, october);
  respond('GET /apartments/2/payments', 200, [paid, failed]);
  respond('GET /payments/7/receipt', 200, receipt);
});

describe('bills', () => {
  it('lists them in order and opens one', async () => {
    await open('/bills');
    const buttons = await screen.findAllByRole('button', { name: /^View the bill for/ });
    expect(buttons.map((b) => b.props.accessibilityLabel)).toEqual([
      t.viewFor('November 2026'),
      t.viewFor('October 2026'),
    ]);
    await press(t.viewFor('November 2026'));
    expect(screen).toHavePathname('/bills/2026-11');
  });

  it('says that the bill of the current month is not out yet, only while that is so', async () => {
    const now = monthOf(new Date());
    respond('GET /apartments/2/bills', 200, [{ ...october, month: '2020-01' }]);
    await open('/bills');
    expect(await screen.findByText(t.notPublishedYet(formatMonth(now)))).toBeTruthy();
    respond('GET /apartments/2/bills', 200, [{ ...october, month: now }]);
    await open('/bills');
    expect(await screen.findByText(formatMonth(now))).toBeTruthy();
    expect(screen.queryByText(t.notPublishedYet(formatMonth(now)))).toBeNull();
  });

  it('says when there are none', async () => {
    respond('GET /apartments/2/bills', 200, []);
    await open('/bills');
    expect(await screen.findByText(t.empty)).toBeTruthy();
  });

  it('explains that an account without an apartment has no bills', async () => {
    respond('GET /auth/me', 200, { ...resident, apartmentId: null });
    await open('/bills');
    expect(await screen.findByText(t.noApartment)).toBeTruthy();
    expect(requests.some((r) => r.route.includes('/bills'))).toBe(false);
  });
});

describe('one bill', () => {
  it('shows the expenses, the unpaid months, the penalties and the total', async () => {
    await open('/bills/2026-11');
    expect(await screen.findByText(t.billFor('November 2026'))).toBeTruthy();
    for (const text of ['Cold water', 'Cleaning', t.arrears, t.penalties, /45\.50/, /100\.00/, /2\.50/, /178\.00/])
      expect(screen.getByText(text)).toBeTruthy();
  });

  it('leaves out the unpaid months and the penalties when there are none', async () => {
    await open('/bills/2026-10');
    expect(await screen.findByText(t.statuses.PAID)).toBeTruthy();
    expect(screen.queryByText(t.arrears)).toBeNull();
    expect(screen.queryByText(t.penalties)).toBeNull();
  });

  it('shows the server message for a month that is not published (404)', async () => {
    respond('GET /apartments/2/bills/2026-12', 404, { message: 'The bill is not published yet.' });
    await open('/bills/2026-12');
    expect(await screen.findByText('The bill is not published yet.')).toBeTruthy();
  });
});

describe('payments', () => {
  it('opens the receipt of a successful payment; a failed one has none', async () => {
    await open('/bills');
    await press(p.title);
    expect(screen).toHavePathname('/bills/payments');
    expect(await screen.findByText(p.statuses.FAILED)).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /^Open receipt/ })).toHaveLength(1);
    await press(p.receiptFor('R-7'));
    expect(screen).toHavePathname('/bills/payments/7');
    expect(await screen.findByText('Ana Popescu')).toBeTruthy();
  });

  it('shares the history as a CSV file', async () => {
    respond(EXPORT, 200, 'Month;Amount (RON)');
    await open('/bills/payments');
    await press(strings.mobile.shareCsv);
    await screen.findByRole('button', { name: strings.mobile.shareCsv, busy: false });
    expect(shareCsv).toHaveBeenCalledWith('Month;Amount (RON)', p.exportFile);
  });

  it('explains why the CSV failed and keeps the list', async () => {
    respond(EXPORT, 'offline');
    await open('/bills/payments');
    await press(strings.mobile.shareCsv);
    expect(await screen.findByText(strings.auth.networkError)).toBeTruthy();
    expect(screen.getByText(p.statuses.FAILED)).toBeTruthy();
    expect(shareCsv).not.toHaveBeenCalled();
  });

  it('prints the receipt, with names escaped', async () => {
    await open('/bills/payments/7');
    await press(p.print);
    const html = jest.mocked(printHtml).mock.calls[0][0];
    expect(html).toContain('Block &lt;12&gt; &amp; Sons');
    expect(html).toContain('Ana Popescu');
  });

  it('explains that a payment has no receipt (404)', async () => {
    respond('GET /payments/6/receipt', 404, { message: 'Receipt not found.' });
    await open('/bills/payments/6');
    expect(await screen.findByText('Receipt not found.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: p.print })).toBeNull();
  });
});
