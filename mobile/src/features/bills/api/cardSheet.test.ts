import { strings } from '@qvorum/shared';
import * as Stripe from '@stripe/stripe-react-native';
import { openCardSheet } from './cardSheet';

jest.mock('@stripe/stripe-react-native', () => ({
  PaymentSheetError: { Failed: 'Failed', Canceled: 'Canceled', Timeout: 'Timeout' },
  initStripe: jest.fn(async () => undefined),
  initPaymentSheet: jest.fn(async () => ({})),
  presentPaymentSheet: jest.fn(async () => ({})),
}));

const present = jest.mocked(Stripe.presentPaymentSheet);

it("opens the sheet for the server's payment", async () => {
  expect(await openCardSheet('secret-1')).toEqual({ name: 'DONE', cardError: null });
  expect(Stripe.initPaymentSheet).toHaveBeenCalledWith(
    expect.objectContaining({ paymentIntentClientSecret: 'secret-1', merchantDisplayName: strings.app.name }),
  );
});

it.each([{ didCancel: true }, { error: { code: 'Canceled', message: 'canceled' } }])(
  'knows when the user closed the sheet: %j',
  async (answer) => {
    present.mockResolvedValueOnce(answer as never);
    expect(await openCardSheet('s')).toEqual({ name: 'CLOSED' });
  },
);

it("passes on Stripe's reason", async () => {
  present.mockResolvedValueOnce({ error: { code: 'Failed', message: 'raw', localizedMessage: 'No funds.' } } as never);
  expect(await openCardSheet('s')).toEqual({ name: 'DONE', cardError: 'No funds.' });
});

it('lets the server find out when the answer is lost', async () => {
  present.mockRejectedValueOnce(new Error('gone'));
  expect(await openCardSheet('s')).toEqual({ name: 'DONE', cardError: null });
});

it('says when the sheet could not be opened, without showing it', async () => {
  present.mockClear();
  jest.mocked(Stripe.initPaymentSheet).mockResolvedValueOnce({ error: { code: 'Failed', message: 'x' } } as never);
  expect(await openCardSheet('s')).toEqual({ name: 'NOT_OPENED' });
  jest.mocked(Stripe.initStripe).mockRejectedValueOnce(new Error('no module'));
  expect(await openCardSheet('s')).toEqual({ name: 'NOT_OPENED' });
  expect(present).not.toHaveBeenCalled();
});
