// Stripe's React Native package has no browser version, and the browser runs this app only during development.
import { strings } from '@qvorum/shared';
import type { CardSheetResult } from './cardSheet.types';

export const cardPaymentsProblem: string | null = strings.mobile.payOnPhoneOnly;

export async function openCardSheet(): Promise<CardSheetResult> {
  return { name: 'NOT_OPENED' };
}
