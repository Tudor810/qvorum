// ViewModel of the online payment (UC8): start it on the server → Stripe's card sheet → ask the server for
// the real result. Whatever the sheet says, only the server's answer decides if the bill is paid.
import { errorMessage, strings, type OnlinePayment, type Payment } from '@qvorum/shared';
import { useState } from 'react';
import { openCardSheet } from '../api/cardSheet';
import { confirmPaymentRequest, startPaymentRequest } from '../api/paymentsApi';

export type PaymentStep =
  | { name: 'review' }
  | { name: 'confirming' }
  /** The result is not known (no answer, or still processing): the only way on is to check again. */
  | { name: 'unconfirmed'; paymentId: number; cardError: string | null; error: string | null }
  | { name: 'succeeded'; payment: Payment }
  | { name: 'failed'; cardError: string | null };

export function usePayment() {
  const [step, setStep] = useState<PaymentStep>({ name: 'review' });
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pay(billItemId: number) {
    setStarting(true);
    setError(null);
    let started: OnlinePayment;
    try {
      started = await startPaymentRequest(billItemId);
    } catch (err) {
      setError(errorMessage(err));
      setStarting(false);
      return;
    }
    const result = await openCardSheet(started.clientSecret);
    setStarting(false);
    if (result.name === 'NOT_OPENED') setError(strings.mobile.cardSheetFailed);
    else if (result.name === 'DONE') await confirm(started.paymentId, result.cardError);
    // CLOSED: back to the amount. Paying again continues the same payment on the server.
  }

  /** After the card sheet, or to check again. cardError: why Stripe refused the payment, if it did. */
  async function confirm(paymentId: number, cardError: string | null) {
    setStep({ name: 'confirming' });
    try {
      const payment = await confirmPaymentRequest(paymentId);
      if (payment.status === 'SUCCEEDED') setStep({ name: 'succeeded', payment });
      else if (payment.status === 'FAILED') setStep({ name: 'failed', cardError });
      else setStep({ name: 'unconfirmed', paymentId, cardError, error: null });
    } catch (err) {
      setStep({ name: 'unconfirmed', paymentId, cardError, error: errorMessage(err) });
    }
  }

  function tryAgain() {
    setError(null);
    setStep({ name: 'review' });
  }

  return { step, starting, error, pay, confirm, tryAgain };
}
