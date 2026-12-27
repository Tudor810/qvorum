// Model: binds the shared deadline endpoints to this app's API client.
import {
  addDeadline,
  deleteDeadline,
  getDeadlines,
  updateDeadline,
  type Deadline,
  type DeadlineInput,
  type Id,
} from '@qvorum/shared'
import { api } from '../../../lib/api'
import { lastDayOf } from '../utils/month'

/** month: "2026-12". */
export function monthDeadlinesRequest(month: string) {
  return getDeadlines(api, `${month}-01`, lastDayOf(month))
}

/** The contract has no endpoint for a single deadline: looks for it in all of them (the server's widest period). */
export async function deadlineRequest(id: Id): Promise<Deadline | undefined> {
  const deadlines = await getDeadlines(api, '2000-01-01', '2100-01-01')
  return deadlines.find((d) => d.id === id)
}

/** id: the deadline to change; undefined to add a new one. */
export function saveDeadlineRequest(input: DeadlineInput, id?: Id) {
  return id === undefined ? addDeadline(api, input) : updateDeadline(api, id, input)
}

export function deleteDeadlineRequest(id: Id) {
  return deleteDeadline(api, id)
}
