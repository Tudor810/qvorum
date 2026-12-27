// What a receipt says, on the screen and on paper.
import { formatDate, formatMoney, formatMonth, strings, type Receipt } from '@qvorum/shared';

const t = strings.payments;

export function receiptRows(receipt: Receipt): [label: string, value: string][] {
  return [
    [t.association, receipt.associationName],
    [t.fiscalCode, receipt.fiscalCode],
    [t.apartment, receipt.apartmentNumber],
    [t.payer, receipt.payerName],
    [t.month, formatMonth(receipt.month)],
    [t.amount, formatMoney(receipt.amount)],
    [t.method, t.methods[receipt.method]],
    [t.paidAt, formatDate(receipt.paidAt)],
  ];
}

const escapeHtml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The page for the print window. Names are typed by people, so they are escaped. */
export function receiptHtml(receipt: Receipt): string {
  const rows = receiptRows(receipt)
    .map(([label, value]) => `<tr><th>${escapeHtml(label)}</th><td>${escapeHtml(value)}</td></tr>`)
    .join('');
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><style>
body { font-family: sans-serif; padding: 40px; }
table { width: 100%; border-collapse: collapse; }
th, td { text-align: left; padding: 10px 0; border-bottom: 1px solid #ccc; }
</style></head><body><h1>${escapeHtml(t.receiptTitle(receipt.receiptNumber))}</h1><table>${rows}</table></body></html>`;
}
