import { ANNOUNCEMENT_TYPES, type AnnouncementType } from '@qvorum/shared'

// Used by the mobile app too, so it lives in shared/src/format.ts.
export { excerpt } from '@qvorum/shared'

/** The ?type= value from the address, if it is a real type; anything else means "all". */
export function parseType(value: string | null): AnnouncementType | undefined {
  return ANNOUNCEMENT_TYPES.find((type) => type === value)
}
