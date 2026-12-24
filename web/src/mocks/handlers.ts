// Every mock handler, grouped by area (one file per area). Only endpoints the server does not
// implement yet belong here; the others go to the real server (main.tsx: onUnhandledFrame 'bypass').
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
