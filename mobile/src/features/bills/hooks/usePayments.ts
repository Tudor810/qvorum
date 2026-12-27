// ViewModel of the payment history, newest first, and of its CSV file.
import { errorMessage, strings } from '@qvorum/shared';
import { useCallback, useState } from 'react';
import { useAuth } from '@/features/auth';
import { useLoad } from '@/hooks/useLoad';
import { shareCsv } from '@/lib/files';
import { exportPaymentsRequest, paymentsRequest } from '../api/billsApi';

export function usePayments() {
  const apartmentId = useAuth().user?.apartmentId ?? null;
  const { data: payments, ...page } = useLoad(
    useCallback(async () => (apartmentId === null ? [] : paymentsRequest(apartmentId)), [apartmentId]),
  );
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  async function exportCsv() {
    if (apartmentId === null) return;
    setExporting(true);
    setExportError(null);
    try {
      await shareCsv(await exportPaymentsRequest(apartmentId), strings.payments.exportFile);
    } catch (err) {
      setExportError(errorMessage(err));
    } finally {
      setExporting(false);
    }
  }

  return { ...page, payments, hasApartment: apartmentId !== null, exporting, exportError, exportCsv };
}
