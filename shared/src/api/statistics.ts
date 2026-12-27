// UC20 – View statistics (docs/api-contract.md). Months are "2026-10"; a period has at most 60 of them.
import type { CategoryExpense, MeterType, MonthCollection, MonthConsumption } from '../types'
import type { ApiClient } from './client'

export interface MonthPeriod {
  from: string
  to: string
}

const query = ({ from, to }: MonthPeriod) => `from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`

export function getConsumption(api: ApiClient, period: MonthPeriod, meterType: MeterType) {
  return api.get<MonthConsumption[]>(`/statistics/consumption?${query(period)}&meterType=${meterType}`)
}

export function getExpenses(api: ApiClient, period: MonthPeriod) {
  return api.get<CategoryExpense[]>(`/statistics/expenses?${query(period)}`)
}

export function getCollections(api: ApiClient, period: MonthPeriod) {
  return api.get<MonthCollection[]>(`/statistics/collections?${query(period)}`)
}
