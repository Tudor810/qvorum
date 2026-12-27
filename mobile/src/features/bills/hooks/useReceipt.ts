// ViewModel of the receipt of one payment, and of printing it.
import { errorMessage } from '@qvorum/shared';
import { useCallback, useState } from 'react';
import { useLoad } from '@/hooks/useLoad';
import { printHtml } from '@/lib/files';
import { receiptRequest } from '../api/billsApi';
import { receiptHtml } from '../utils/receipt';

export function useReceipt(paymentId: number) {
  const { data: receipt, ...page } = useLoad(useCallback(() => receiptRequest(paymentId), [paymentId]));
  const [printError, setPrintError] = useState<string | null>(null);

  async function print() {
    if (!receipt) return;
    setPrintError(null);
    try {
      await printHtml(receiptHtml(receipt));
    } catch (err) {
      setPrintError(errorMessage(err));
    }
  }

  return { ...page, receipt, printError, print };
}
