/**
 * What happened in Stripe's card sheet. DONE does not mean paid: only the server knows that.
 * cardError: Stripe's reason, when it refused the payment.
 */
export type CardSheetResult = { name: 'NOT_OPENED' } | { name: 'CLOSED' } | { name: 'DONE'; cardError: string | null };
