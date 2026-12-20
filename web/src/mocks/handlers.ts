// Every mock handler, grouped by area (one file per area). Only endpoints the server does not
// implement yet belong here; the others go to the real server (main.tsx: onUnhandledFrame 'bypass').
import { http, HttpResponse } from 'msw/http'
import { meHandlers } from './me'

export const handlers = [
  ...meHandlers,

  http.get('*/announcements', () =>
    HttpResponse.json([
      { id: 1, title: 'Water shut-off on Friday', content: '…', type: 'PLANNED_WORK',
        eventDate: '2026-11-28', publishedAt: '2026-11-23T09:00:00Z', read: false, readCount: 3 },
    ]),
  ),
]
