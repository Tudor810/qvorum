// The rules are the same on web and mobile, so they live in shared/src/rules/issues.ts.
import type { ReportValues as SharedReportValues } from '@qvorum/shared'

export { photoError, validateReport, type ReportErrors } from '@qvorum/shared'

export type ReportValues = SharedReportValues<File>
