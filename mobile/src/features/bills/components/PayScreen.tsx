// View: UC8 – pay a bill by card: amount → Stripe's card sheet → result.
import { formatMoney, formatMonth, payableBill, strings, type BillItem } from '@qvorum/shared';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { LoadStatus } from '@/components/LoadStatus';
import { Screen } from '@/components/Screen';
import { AppText, Button, Card, ErrorMessage, SuccessMessage } from '@/components/ui';
import { cardPaymentsProblem } from '../api/cardSheet';
import { useBills } from '../hooks/useBills';
import { usePayment } from '../hooks/usePayment';
import { PayAction } from './PayAction';

const t = strings.pay;

export function PayScreen() {
  const { month } = useLocalSearchParams<{ month: string }>();
  const { bills, hasApartment, loading, error, refreshing, refresh, retry } = useBills();
  const bill = bills?.find((b) => b.month === month) ?? null;

  return (
    <Screen edges={['left', 'right', 'bottom']} refreshing={refreshing} onRefresh={() => void refresh()}>
      {hasApartment ? null : <AppText color="textMuted">{strings.bills.noApartment}</AppText>}
      <LoadStatus loading={loading} error={error} onRetry={retry} />
      {hasApartment && bills && !bill ? <ErrorMessage>{t.billNotFound}</ErrorMessage> : null}
      {bill && bills ? (
        <>
          <AppText variant="title" accessibilityRole="header">
            {t.title(formatMonth(bill.month))}
          </AppText>
          <Card>
            <PayBill key={bill.id} bill={bill} bills={bills} />
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

function PayBill({ bill, bills }: { bill: BillItem; bills: BillItem[] }) {
  const { step, starting, error, pay, confirm, tryAgain } = usePayment();
  const router = useRouter();

  // The result first: the list may be loaded again, with the bill paid, while the result is on the screen.
  switch (step.name) {
    case 'confirming':
      return <AppText color="textMuted">{t.confirming}</AppText>;
    case 'unconfirmed':
      return (
        <>
          <ErrorMessage>{step.error ? t.unconfirmed : t.pending}</ErrorMessage>
          {step.error ? <AppText color="textMuted">{step.error}</AppText> : null}
          <Button title={t.checkAgain} onPress={() => void confirm(step.paymentId, step.cardError)} />
        </>
      );
    case 'succeeded':
      return (
        <>
          <SuccessMessage>{t.succeeded(formatMoney(step.payment.amount))}</SuccessMessage>
          <Button
            title={t.viewReceipt}
            // replace: going back from the receipt leads to the bill, not to this finished payment.
            onPress={() => router.replace({ pathname: '/bills/payments/[id]', params: { id: step.payment.id } })}
          />
        </>
      );
    case 'failed':
      return (
        <>
          <ErrorMessage>{[step.cardError, t.failed].filter(Boolean).join(' ')}</ErrorMessage>
          <Button title={t.tryAgain} onPress={tryAgain} />
        </>
      );
    case 'review':
      if (bill.status === 'PAID') return <SuccessMessage>{t.alreadyPaid}</SuccessMessage>;
      if (payableBill(bills)?.id !== bill.id) return <PayAction bill={bill} bills={bills} />;
      return (
        <>
          <AppText>
            {t.amount}: <AppText variant="bodyStrong">{formatMoney(bill.total)}</AppText>
          </AppText>
          {bill.arrears > 0 ? (
            <AppText variant="caption" color="textMuted">
              {t.coversOlder}
            </AppText>
          ) : null}
          <ErrorMessage>{error ?? cardPaymentsProblem}</ErrorMessage>
          {cardPaymentsProblem ? null : (
            <>
              <Button title={t.continue} loading={starting} onPress={() => void pay(bill.id)} />
              <AppText variant="caption" color="textMuted">
                {t.cardHint}
              </AppText>
            </>
          )}
        </>
      );
  }
}
