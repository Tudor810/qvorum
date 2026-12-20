import { ANNOUNCEMENT_TYPES, type AnnouncementType } from '@qvorum/shared'

/** The first part of a long text, cut at a word, for the list. */
export function excerpt(text: string, max = 140): string {
  const flat = text.replace(/\s+/g, ' ').trim()
  if (flat.length <= max) return flat
  const cut = flat.slice(0, max)
  return `${cut.slice(0, cut.lastIndexOf(' ') > 0 ? cut.lastIndexOf(' ') : max)}…`
}

/** The ?type= value from the address, if it is a real type; anything else means "all". */
export function parseType(value: string | null): AnnouncementType | undefined {
  return ANNOUNCEMENT_TYPES.find((type) => type === value)
}
