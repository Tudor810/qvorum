// View: UC7 – the apartment's published bills, newest first.
import { formatDate, formatMoney, formatMonth, strings, type BillItem } from '@qvorum/shared';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { LoadStatus } from '@/components/LoadStatus';
import { Screen } from '@/components/Screen';
import { AppText, Button, Card, StatusBadge } from '@/components/ui';
import { makeStyles } from '@/lib/theme';
import { useBills } from '../hooks/useBills';
import { PayAction } from './PayAction';

const t = strings.bills;

export function BillsScreen() {
  const { bills, hasApartment, unpublishedMonth, loading, error, refreshing, refresh, retry } = useBills();
  const router = useRouter();

  return (
    <Screen edges={['left', 'right']} refreshing={refreshing} onRefresh={() => void refresh()}>
      <AppText color="textMuted">{hasApartment ? t.intro : t.noApartment}</AppText>
      {hasApartment ? (
        <Button title={strings.payments.title} variant="secondary" onPress={() => router.push('/bills/payments')} />
      ) : null}
      <LoadStatus loading={loading} error={error} onRetry={retry} />
      {hasApartment && bills?.length === 0 ? <AppText color="textMuted">{t.empty}</AppText> : null}
      {bills && bills.length > 0 && unpublishedMonth ? (
        <AppText variant="caption" color="textMuted">
          {t.notPublishedYet(formatMonth(unpublishedMonth))}
        </AppText>
      ) : null}
      {bills?.map((bill) => (
        <BillCard
          key={bill.id}
          bill={bill}
          bills={bills}
          onOpen={() => router.push({ pathname: '/bills/[month]', params: { month: bill.month } })}
        />
      ))}
    </Screen>
  );
}

function BillCard({ bill, bills, onOpen }: { bill: BillItem; bills: BillItem[]; onOpen: () => void }) {
  const styles = useStyles();
  const month = formatMonth(bill.month);
  return (
    <Card>
      <View style={styles.row}>
        <AppText variant="heading" accessibilityRole="header">
          {month}
        </AppText>
        <StatusBadge status={bill.status} label={t.statuses[bill.status]} />
      </View>
      <AppText variant="bodyStrong">{formatMoney(bill.total)}</AppText>
      <AppText variant="caption" color="textMuted">
        {t.due}: {formatDate(bill.dueDate)}
      </AppText>
      <Button title={t.view} accessibilityLabel={t.viewFor(month)} variant="secondary" onPress={onOpen} />
      <PayAction bill={bill} bills={bills} />
    </Card>
  );
}

const useStyles = makeStyles((t) => ({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: t.spacing.sm },
}));
