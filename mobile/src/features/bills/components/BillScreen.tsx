// View: UC7 – one month's bill: the expenses, what is carried over, and the total.
import { formatDate, formatMoney, formatMonth, strings, type BillItem } from '@qvorum/shared';
import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { LoadStatus } from '@/components/LoadStatus';
import { Screen } from '@/components/Screen';
import { AppText, Card, StatusBadge } from '@/components/ui';
import { makeStyles } from '@/lib/theme';
import { useBill } from '../hooks/useBill';
import { useBills } from '../hooks/useBills';
import { DetailRow } from './DetailRow';
import { PayAction } from './PayAction';

const t = strings.bills;

export function BillScreen() {
  const { month } = useLocalSearchParams<{ month: string }>();
  const { bill, hasApartment, loading, error, refreshing, refresh, retry } = useBill(month);
  // Only to know which bill is payable; without the list there is just no Pay button.
  const { bills } = useBills();

  return (
    <Screen edges={['left', 'right', 'bottom']} refreshing={refreshing} onRefresh={() => void refresh()}>
      {hasApartment ? null : <AppText color="textMuted">{t.noApartment}</AppText>}
      <LoadStatus loading={loading} error={error} onRetry={retry} />
      {bill ? <BillDetails bill={bill} /> : null}
      {bill && bills ? <PayAction bill={bill} bills={bills} /> : null}
    </Screen>
  );
}

function BillDetails({ bill }: { bill: BillItem }) {
  const styles = useStyles();
  return (
    <>
      <View style={styles.heading}>
        <AppText variant="title" accessibilityRole="header">
          {t.billFor(formatMonth(bill.month))}
        </AppText>
        <StatusBadge status={bill.status} label={t.statuses[bill.status]} />
        <AppText color="textMuted">
          {t.apartment} {bill.apartmentNumber} · {t.due}: {formatDate(bill.dueDate)}
        </AppText>
      </View>
      <Card>
        <AppText variant="heading" accessibilityRole="header">
          {t.breakdown}
        </AppText>
        {bill.lines.map((line, i) => (
          // The contract gives lines no id, and two invoices can share a category.
          <DetailRow
            key={i}
            label={line.category}
            note={`${t.split}: ${t.splitMethods[line.splitMethod].toLowerCase()}`}
            value={formatMoney(line.amount)}
          />
        ))}
        {bill.arrears > 0 ? <DetailRow label={t.arrears} value={formatMoney(bill.arrears)} /> : null}
        {bill.penalties > 0 ? <DetailRow label={t.penalties} value={formatMoney(bill.penalties)} /> : null}
        <View style={styles.total}>
          <DetailRow label={t.total} value={formatMoney(bill.total)} strong />
        </View>
      </Card>
    </>
  );
}

const useStyles = makeStyles((t) => ({
  heading: { gap: t.spacing.xs },
  total: { borderTopWidth: 1, borderTopColor: t.colors.border, paddingTop: t.spacing.md },
}));
