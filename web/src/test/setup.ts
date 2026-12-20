// Runs before every test file.
import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterAll, afterEach, beforeAll } from 'vitest'
import { mockDb } from '../mocks/utils'
import { server } from './server'

// 'error': a request without a mock fails the test, instead of silently hitting a real server.
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => {
  cleanup()
  server.resetHandlers()
  localStorage.clear()
  mockDb.profileChanges.clear()
  mockDb.passwords.clear()
  mockDb.announcementReads.clear()
})
afterAll(() => server.close())
