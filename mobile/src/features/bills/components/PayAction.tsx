// View: the Pay button of an unpaid bill, or where to pay it when a newer bill already includes it.
import { formatMonth, payableBill, strings, type BillItem } from '@qvorum/shared';
import { useRouter } from 'expo-router';
import { Button } from '@/components/ui';

const t = strings.pay;

/** bills: all the bills of the apartment, to know which one is payable. */
export function PayAction({ bill, bills }: { bill: BillItem; bills: BillItem[] }) {
  const router = useRouter();
  const payable = payableBill(bills);
  if (bill.status === 'PAID' || !payable) return null;

  if (payable.month !== bill.month) {
    return (
      <Button
        title={t.includedIn(formatMonth(payable.month))}
        variant="ghost"
        onPress={() => router.push({ pathname: '/bills/[month]', params: { month: payable.month } })}
      />
    );
  }
  return (
    <Button
      title={t.pay}
      accessibilityLabel={t.payFor(formatMonth(bill.month))}
      onPress={() => router.push({ pathname: '/bills/[month]/pay', params: { month: bill.month } })}
    />
  );
}
