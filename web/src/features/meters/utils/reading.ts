// The rules are the same on web and mobile, so they live in shared/src/rules/meters.ts.
import type { ReadingValues as SharedReadingValues } from '@qvorum/shared'

export { formatReading, parseReading, photoError, validateReading, type ReadingErrors } from '@qvorum/shared'

export type ReadingValues = SharedReadingValues<File>
