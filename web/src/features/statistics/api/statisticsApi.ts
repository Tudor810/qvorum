// Model: binds the shared statistics endpoints to this app's API client.
import {
  getCollections,
  getConsumption,
  getExpenses,
  type CategoryExpense,
  type MeterType,
  type MonthCollection,
  type MonthConsumption,
  type MonthPeriod,
} from '@qvorum/shared'
import { api } from '../../../lib/api'

export interface Statistics {
  consumption: MonthConsumption[]
  expenses: CategoryExpense[]
  collections: MonthCollection[]
}

export async function statisticsRequest(period: MonthPeriod, meterType: MeterType): Promise<Statistics> {
  const [consumption, expenses, collections] = await Promise.all([
    getConsumption(api, period, meterType),
    getExpenses(api, period),
    getCollections(api, period),
  ])
  return { consumption, expenses, collections }
}
