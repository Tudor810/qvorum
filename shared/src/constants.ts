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
