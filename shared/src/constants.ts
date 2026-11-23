export const ROLES = {
  RESIDENT: 'RESIDENT',
  ADMINISTRATOR: 'ADMINISTRATOR',
  PRESIDENT: 'PRESIDENT',
} as const

export type Role = (typeof ROLES)[keyof typeof ROLES]

/** Meter types in the order they are shown. */
export const METER_TYPES = ['COLD_WATER', 'HOT_WATER', 'GAS'] as const
