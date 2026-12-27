// View: UC7 – the receipt of a payment, to print or save as PDF from the phone's print window.
import { strings } from '@qvorum/shared';
import { useLocalSearchParams } from 'expo-router';
import { LoadStatus } from '@/components/LoadStatus';
import { Screen } from '@/components/Screen';
import { AppText, Button, Card, ErrorMessage } from '@/components/ui';
import { useReceipt } from '../hooks/useReceipt';
import { receiptRows } from '../utils/receipt';
import { DetailRow } from './DetailRow';

const t = strings.payments;

export function ReceiptScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { receipt, loading, error, refreshing, refresh, retry, printError, print } = useReceipt(Number(id));

  return (
    <Screen edges={['left', 'right', 'bottom']} refreshing={refreshing} onRefresh={() => void refresh()}>
      <LoadStatus loading={loading} error={error} onRetry={retry} />
      {receipt ? (
        <>
          <AppText variant="title" accessibilityRole="header">
            {t.receiptTitle(receipt.receiptNumber)}
          </AppText>
          <Card>
            {receiptRows(receipt).map(([label, value]) => (
              <DetailRow key={label} label={label} value={value} />
            ))}
          </Card>
          <ErrorMessage>{printError}</ErrorMessage>
          <Button title={t.print} onPress={() => void print()} />
        </>
      ) : null}
    </Screen>
  );
}
