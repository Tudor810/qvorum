// Model: binds the shared online payment endpoints to this app's API client.
import { confirmOnlinePayment, startOnlinePayment, type Id } from '@qvorum/shared';
import { api } from '@/lib/api';

export function startPaymentRequest(billItemId: Id) {
  return startOnlinePayment(api, billItemId);
}

export function confirmPaymentRequest(paymentId: Id) {
  return confirmOnlinePayment(api, paymentId);
}
