// UC8 – which bill can be paid.
import type { BillItem } from '../types'

/**
 * The bill to pay, or null when everything is paid. Each bill's total already includes the unpaid months
 * before it (arrears), so only the newest unpaid one is payable: paying it covers the older ones too.
 */
export function payableBill(bills: BillItem[]): BillItem | null {
  return bills
    .filter((b) => b.status === 'UNPAID')
    .reduce<BillItem | null>((newest, b) => (!newest || b.month > newest.month ? b : newest), null)
}
