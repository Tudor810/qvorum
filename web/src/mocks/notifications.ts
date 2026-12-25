// Mocks for UC4 – View notifications (only for the tests: the server has them): the list, "mark as read" and
// the live connection. The WebSocket mock speaks enough STOMP for the real client library to work with it.
// To see a live notification: report an issue (UC10) and wait about 10 seconds.
// To try the error path: PUT /notifications/999/read gives 404.
import { NOTIFICATIONS_QUEUE, type AppNotification } from '@qvorum/shared'
import { http, HttpResponse } from 'msw/http'
import { ws } from 'msw/ws'
import { apiError, apiUrl, latency, loggedInUser, mockDb } from './utils'

function seedNotifications(): AppNotification[] {
  return [
    {
      id: 4,
      type: 'NEW_VOTE',
      title: 'New vote: Repainting the staircase',
      message: 'Choose one of the three options before the deadline.',
      referenceId: 5,
      createdAt: '2026-12-20T10:00:00Z',
      read: false,
    },
    {
      id: 3,
      type: 'NEW_ANNOUNCEMENT',
      title: 'Hot water shut-off on Monday',
      message: 'There will be no hot water on Monday, 28 December, between 08:00 and 16:00.',
      referenceId: 6,
      createdAt: '2026-12-19T09:30:00Z',
      read: false,
    },
    {
      id: 2,
      type: 'ISSUE_UPDATE',
      title: 'Your issue report is in progress',
      message: 'AquaFix will come on Monday between 10:00 and 12:00.',
      referenceId: 102,
      createdAt: '2026-12-11T09:10:00Z',
      read: true,
    },
    {
      id: 1,
      type: 'DUE_DATE',
      title: 'The bill for November 2026 was published',
      message: 'Please pay it by 20 December 2026.',
      referenceId: 104,
      createdAt: '2026-12-05T08:00:00Z',
      read: true,
    },
  ]
}

function notificationsOf(userId: number): AppNotification[] {
  let list = mockDb.notifications.get(userId)
  if (!list) mockDb.notifications.set(userId, (list = seedNotifications()))
  return list
}

// --- Live connection: STOMP 1.2 frames are "COMMAND\nheader:value\n...\n\nbody\0" ---

interface Subscriber {
  userId: number
  subscriptionId: string
  send: (frame: string) => void
  close: (code: number, reason?: string) => void
}
const subscribers = new Set<Subscriber>()

function frame(command: string, headers: Record<string, string>, body = ''): string {
  const lines = Object.entries(headers).map(([name, value]) => `${name}:${value}`)
  return `${[command, ...lines].join('\n')}\n\n${body}\0`
}

function parseFrame(data: string) {
  const [head] = data.split('\n\n')
  const [command, ...lines] = head.trim().split('\n')
  const headers = new Map(lines.map((l) => [l.slice(0, l.indexOf(':')), l.slice(l.indexOf(':') + 1).trim()] as const))
  return { command, headers }
}

let nextId = 100

/** Saves a notification for the user and, when they are connected, sends it live. */
export function notify(userId: number, input: Pick<AppNotification, 'type' | 'title' | 'message' | 'referenceId'>) {
  const notification: AppNotification = { ...input, id: nextId++, createdAt: new Date().toISOString(), read: false }
  notificationsOf(userId).unshift(notification)
  for (const s of subscribers) {
    if (s.userId !== userId) continue
    const headers = {
      subscription: s.subscriptionId,
      'message-id': String(notification.id),
      destination: NOTIFICATIONS_QUEUE,
      'content-type': 'application/json',
    }
    s.send(frame('MESSAGE', headers, JSON.stringify(notification)))
  }
  return notification
}

/** Drops the user's live connections, as the server does (4001: by the system administrator, UC24). */
export function disconnect(userId: number, code: number) {
  for (const s of [...subscribers]) if (s.userId === userId) s.close(code)
}

/** How many live connections the user has (for tests). */
export const connectionsOf = (userId: number) => [...subscribers].filter((s) => s.userId === userId).length

const live = ws.link(apiUrl('/ws').replace(/^http/, 'ws'))

export const notificationHandlers = [
  live.addEventListener('connection', ({ client }) => {
    let subscriber: Subscriber | null = null
    client.addEventListener('close', () => {
      if (subscriber) subscribers.delete(subscriber)
    })
    client.addEventListener('message', async (event) => {
      if (typeof event.data !== 'string') return
      const { command, headers } = parseFrame(event.data)
      if (command === 'CONNECT' || command === 'STOMP') {
        client.send(frame('CONNECTED', { version: '1.2', 'heart-beat': '0,0' }))
      } else if (command === 'SUBSCRIBE' && headers.get('destination') === NOTIFICATIONS_QUEUE) {
        const token = new URL(client.url).searchParams.get('token')
        const user = await loggedInUser(
          new Request(apiUrl('/ws'), { headers: { Authorization: `Bearer ${token}` } }),
        ).catch(() => null)
        if (!user || user instanceof Response) return client.close(1008, 'Invalid token')
        subscriber = {
          userId: user.id,
          subscriptionId: headers.get('id') ?? '',
          send: (text) => client.send(text),
          close: (code, reason) => client.close(code, reason),
        }
        subscribers.add(subscriber)
      } else if (command === 'DISCONNECT') {
        if (subscriber) subscribers.delete(subscriber)
        const receipt = headers.get('receipt')
        if (receipt) client.send(frame('RECEIPT', { 'receipt-id': receipt }))
      }
    })
  }),

  http.get(apiUrl('/notifications'), async ({ request }) => {
    await latency()
    const user = await loggedInUser(request)
    if (user instanceof Response) return user
    const unreadOnly = new URL(request.url).searchParams.get('unreadOnly') === 'true'
    return HttpResponse.json(notificationsOf(user.id).filter((n) => !unreadOnly || !n.read))
  }),

  http.put(apiUrl('/notifications/read-all'), async ({ request }) => {
    await latency()
    const user = await loggedInUser(request)
    if (user instanceof Response) return user
    for (const n of notificationsOf(user.id)) n.read = true
    return new HttpResponse(null, { status: 204 })
  }),

  http.put(apiUrl('/notifications/:id/read'), async ({ request, params }) => {
    await latency()
    const user = await loggedInUser(request)
    if (user instanceof Response) return user
    const notification = notificationsOf(user.id).find((n) => n.id === Number(params.id))
    if (!notification) return apiError(404, 'Notification not found.')
    notification.read = true
    return new HttpResponse(null, { status: 204 })
  }),
]
