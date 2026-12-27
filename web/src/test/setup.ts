// Runs before every test file.
//
// File uploads: in the jsdom environment MSW never finishes reading a multipart body (a photo upload),
// so page tests override the upload endpoint, and the multipart path itself is tested in Node
// (files starting with "// @vitest-environment node", e.g. src/mocks/issues.test.ts).
import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterAll, afterEach, beforeAll } from 'vitest'
import { mockDb } from '../mocks/utils'
import { server } from './server'

// findBy... and waitFor give up after 1 s by default, too little for a first render on a busy computer (3 s was too).
configure({ asyncUtilTimeout: 8000 })

// 'error': a request without a mock fails the test, instead of silently hitting a real server.
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => {
  cleanup()
  server.resetHandlers()
  globalThis.localStorage?.clear() // missing in the tests that run in Node (// @vitest-environment node)
  mockDb.profileChanges.clear()
  mockDb.passwords.clear()
  mockDb.announcementReads.clear()
  mockDb.issues.clear()
  mockDb.occupancy.clear()
  mockDb.meters.clear()
  mockDb.bills.clear()
  mockDb.cardOutcomes.clear()
  mockDb.ballots.clear()
  mockDb.notifications.clear()
  mockDb.closedVotes.clear()
  mockDb.associations.clear()
  mockDb.apartments.clear()
})
afterAll(() => server.close())
