// Model: binds the shared arrears and cash payment endpoints to this app's API client.
import {
  getApartmentArrears,
  getApartments,
  getArrears,
  getBills,
  recordCashPayment,
  type CashPaymentInput,
  type Id,
  type IsoDate,
} from '@qvorum/shared'
import { api } from '../../../lib/api'

export function arrearsRequest(date: IsoDate) {
  return getArrears(api, date)
}

export function apartmentArrearsRequest(apartmentId: Id, date: IsoDate) {
  return getApartmentArrears(api, apartmentId, date)
}

export function apartmentsRequest() {
  return getApartments(api)
}

/** All published bills of the apartment: the newest unpaid one is the one to pay, and it may not be late yet. */
export function billsRequest(apartmentId: Id) {
  return getBills(api, apartmentId)
}

export function cashPaymentRequest(input: CashPaymentInput) {
  return recordCashPayment(api, input)
}
