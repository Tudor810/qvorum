// The same mock handlers as in the browser (src/mocks/handlers.ts), but intercepting Node's fetch.
// A test can add or override handlers for itself with server.use(...); they are reset after each test.
import { setupServer } from 'msw/node'
import { handlers } from '../mocks/handlers'

export const server = setupServer(...handlers)
