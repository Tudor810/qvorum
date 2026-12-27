export const ROLES = {
  RESIDENT: 'RESIDENT',
  ADMINISTRATOR: 'ADMINISTRATOR',
  PRESIDENT: 'PRESIDENT',
} as const

export type Role = (typeof ROLES)[keyof typeof ROLES]

/** Meter types in the order they are shown. */
export const METER_TYPES = ['COLD_WATER', 'HOT_WATER', 'GAS'] as const

/** Kinds of notice board posts (UC3, UC14), in the order the filter shows them. */
export const ANNOUNCEMENT_TYPES = ['ANNOUNCEMENT', 'PLANNED_WORK', 'BUILDING_CHANGE'] as const
export type AnnouncementType = (typeof ANNOUNCEMENT_TYPES)[number]

/** Issue report categories (UC10), in the order the form shows them. */
export const ISSUE_CATEGORIES = ['PLUMBING', 'ELECTRICAL', 'ELEVATOR', 'OTHER'] as const
export type IssueCategory = (typeof ISSUE_CATEGORIES)[number]

/** Issue report statuses; they only move forward: NEW → IN_PROGRESS → RESOLVED. */
export const ISSUE_STATUSES = ['NEW', 'IN_PROGRESS', 'RESOLVED'] as const
export type IssueStatus = (typeof ISSUE_STATUSES)[number]

/** Upload limits for photos (contract §1.1). */
export const PHOTO_MAX_BYTES = 5 * 1024 * 1024
export const PHOTO_TYPES = ['image/jpeg', 'image/png'] as const

/** The highest late payment penalty the law allows, in percent per day (contract, UC11). */
export const MAX_PENALTY_RATE = 0.2

/** How an invoice is split between apartments (UC16), in the order the form shows them. */
export const SPLIT_METHODS = ['CONSUMPTION', 'OCCUPANTS', 'SHARE'] as const

/** The categories the server accepts for a split by consumption: one per meter type. */
export const CONSUMPTION_CATEGORIES = ['Cold water', 'Hot water', 'Gas'] as const
