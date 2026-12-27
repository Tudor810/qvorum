// View: UC7 – the payment history, with a receipt for each successful payment and a CSV file.
import { formatDate, formatMoney, formatMonth, strings, type Payment } from '@qvorum/shared';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { LoadStatus } from '@/components/LoadStatus';
import { Screen } from '@/components/Screen';
import { AppText, Button, Card, ErrorMessage, StatusBadge } from '@/components/ui';
import { makeStyles } from '@/lib/theme';
import { usePayments } from '../hooks/usePayments';

const t = strings.payments;

export function PaymentsScreen() {
  const page = usePayments();
  const { payments } = page;
  const router = useRouter();

  return (
    <Screen
      edges={['left', 'right', 'bottom']}
      refreshing={page.refreshing}
      onRefresh={() => void page.refresh()}>
      {page.hasApartment ? null : <AppText color="textMuted">{strings.bills.noApartment}</AppText>}
      <LoadStatus loading={page.loading} error={page.error} onRetry={page.retry} />
      {page.hasApartment && payments?.length === 0 ? <AppText color="textMuted">{t.empty}</AppText> : null}
      {payments && payments.length > 0 ? (
        <>
          <Button
            title={strings.mobile.shareCsv}
            variant="secondary"
            loading={page.exporting}
            onPress={() => void page.exportCsv()}
          />
          <ErrorMessage>{page.exportError}</ErrorMessage>
          {payments.map((payment) => (
            <PaymentCard
              key={payment.id}
              payment={payment}
              onOpenReceipt={() => router.push({ pathname: '/bills/payments/[id]', params: { id: payment.id } })}
            />
          ))}
        </>
      ) : null}
    </Screen>
  );
}

function PaymentCard({ payment: p, onOpenReceipt }: { payment: Payment; onOpenReceipt: () => void }) {
  const styles = useStyles();
  return (
    <Card>
      <View style={styles.row}>
        <AppText variant="heading" accessibilityRole="header">
          {formatMonth(p.month)}
        </AppText>
        <StatusBadge status={p.status} label={t.statuses[p.status]} />
      </View>
      <AppText variant="bodyStrong">{formatMoney(p.amount)}</AppText>
      <AppText variant="caption" color="textMuted">
        {t.method}: {t.methods[p.method]}
        {p.paidAt ? ` · ${t.paidAt} ${formatDate(p.paidAt)}` : ''}
      </AppText>
      {p.receiptNumber ? (
        <Button
          title={t.receiptTitle(p.receiptNumber)}
          accessibilityLabel={t.receiptFor(p.receiptNumber)}
          variant="secondary"
          onPress={onOpenReceipt}
        />
      ) : null}
    </Card>
  );
}

const useStyles = makeStyles((t) => ({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: t.spacing.sm },
}));
