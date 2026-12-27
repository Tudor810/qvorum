import type { AppNotification } from '@qvorum/shared'
import { expect, it } from 'vitest'
import { mergeNotifications, targetPath } from './notifications'

const n = (id: number, createdAt: string, read = false) => ({ id, createdAt, read }) as AppNotification
const about = (type: AppNotification['type'], referenceId: number | null) => ({ type, referenceId }) as AppNotification

it('opens the item a notification is about', () => {
  expect(targetPath(about('NEW_VOTE', 5), ['RESIDENT'])).toBe('/votes/5')
  expect(targetPath(about('NEW_ANNOUNCEMENT', 6), ['RESIDENT'])).toBe('/notice-board/6')
  expect(targetPath(about('ISSUE_UPDATE', 102), ['RESIDENT'])).toBe('/issues/102')
  expect(targetPath(about('ISSUE_UPDATE', null), ['RESIDENT'])).toBe('/issues')
  expect(targetPath(about('DUE_DATE', 104), ['RESIDENT'])).toBe('/bills')
  expect(targetPath(about('DEADLINE', 1), ['RESIDENT'])).toBeNull()
})

it('sends the administrator to their own pages', () => {
  expect(targetPath(about('ISSUE_UPDATE', 102), ['ADMINISTRATOR'])).toBe('/admin/issues/102')
  expect(targetPath(about('DEADLINE', 7), ['ADMINISTRATOR'])).toBe('/admin/calendar/7/edit')
  expect(targetPath(about('APPROVAL_RESULT', 1), ['ADMINISTRATOR'])).toBeNull()
})

it('merges without duplicates, newest first', () => {
  const merged = mergeNotifications([n(1, '2026-12-01'), n(3, '2026-12-03')], [n(1, '2026-12-01', true), n(2, '2026-12-02')])
  expect(merged.map((x) => x.id)).toEqual([3, 2, 1])
  expect(merged[2].read).toBe(true)
})
