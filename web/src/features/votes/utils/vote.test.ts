import type { Vote } from '@qvorum/shared'
import { expect, it } from 'vitest'
import { formatPercent, isOpen } from './vote'

const now = Date.parse('2026-12-21T12:00:00Z')
const vote = (status: Vote['status'], deadline: string) => ({ status, deadline }) as Vote

it('is open only while active and before the deadline', () => {
  expect(isOpen(vote('ACTIVE', '2026-12-21T12:00:01Z'), now)).toBe(true)
  expect(isOpen(vote('ACTIVE', '2026-12-21T12:00:00Z'), now)).toBe(false)
  expect(isOpen(vote('CLOSED', '2026-12-30T12:00:00Z'), now)).toBe(false)
})

it('formats percents with at most one decimal', () => {
  expect(formatPercent(54.24)).toBe('54.2%')
  expect(formatPercent(50)).toBe('50%')
})
