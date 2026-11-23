import { http, HttpResponse } from 'msw/http'

export const handlers = [
  http.get('*/announcements', () =>
    HttpResponse.json([
      { id: 1, title: 'Water shut-off on Friday', content: '…', type: 'PLANNED_WORK',
        eventDate: '2026-11-28', publishedAt: '2026-11-23T09:00:00Z', read: false, readCount: 3 },
    ]),
  ),
]   