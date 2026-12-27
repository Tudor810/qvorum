// Test runner settings. Kept apart from vite.config.ts so the tests do not load the MSW browser
// plugin: in tests the mocks run in Node (src/test/server.ts) instead of a service worker.
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    // The long forms take almost 5 s, the default limit, and fail when the computer is busy.
    testTimeout: 15_000,
    // A fixed address, so tests never depend on the developer's .env. The mocks match any host.
    env: { VITE_API_URL: 'http://api.test' },
  },
})
