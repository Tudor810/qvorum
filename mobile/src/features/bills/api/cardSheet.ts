// Stripe's own card form, shown over the app: the card details go from it straight to Stripe.
import { strings } from '@qvorum/shared';
import { initPaymentSheet, initStripe, PaymentSheetError, presentPaymentSheet } from '@stripe/stripe-react-native';
import type { CardSheetResult } from './cardSheet.types';

const publishableKey = process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY;

/** Why this app cannot take card payments, or null when it can. */
export const cardPaymentsProblem: string | null = publishableKey ? null : strings.pay.notConfigured;

export async function openCardSheet(clientSecret: string): Promise<CardSheetResult> {
  try {
    await initStripe({ publishableKey: publishableKey ?? '' });
    const { error } = await initPaymentSheet({
      merchantDisplayName: strings.app.name,
      paymentIntentClientSecret: clientSecret,
      style: 'automatic', // light or dark, like the phone
    });
    if (error) return { name: 'NOT_OPENED' };
  } catch {
    return { name: 'NOT_OPENED' };
  }
  try {
    // A declined card can be corrected inside the sheet, so it is not an answer here.
    const { error, didCancel } = await presentPaymentSheet();
    if (didCancel || error?.code === PaymentSheetError.Canceled) return { name: 'CLOSED' };
    return { name: 'DONE', cardError: error ? (error.localizedMessage ?? error.message) : null };
  } catch {
    return { name: 'DONE', cardError: null }; // not known if the card was charged: the server asks Stripe
  }
}
