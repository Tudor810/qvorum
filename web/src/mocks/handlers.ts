// Every mock handler, grouped by area (one file per area).
//   - handlers: for the tests, which never use a real server;
//   - browserHandlers: for the browser with VITE_API_MOCKS=true, only the endpoints the server does not have yet.
import type { AnyHandler } from 'msw'
import { announcementHandlers } from './announcements'
import { apartmentHandlers } from './apartments'
import { associationHandlers } from './associations'
import { billHandlers } from './bills'
import { issueHandlers } from './issues'
import { meHandlers } from './me'
import { meterHandlers } from './meters'
import { notificationHandlers } from './notifications'
import { occupancyHandlers } from './occupancy'
import { paymentHandlers } from './payments'
import { voteHandlers } from './votes'

/** Add an area here while its endpoints are missing on the server, and remove it afterwards. Now the server has them all. */
export const browserHandlers: AnyHandler[] = []

export const handlers = [
  ...meHandlers,
  ...announcementHandlers,
  ...issueHandlers,
  ...occupancyHandlers,
  ...meterHandlers,
  ...billHandlers,
  ...paymentHandlers,
  ...voteHandlers,
  ...notificationHandlers,
  ...associationHandlers,
  ...apartmentHandlers,
]
