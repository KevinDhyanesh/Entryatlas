import type { FeatureReport } from '../components/FeatureReportForm'

export type InboxTab = 'pending' | 'reviewed'

/** Reports shown on one page of the reviewer inbox and of "My reports". */
export const reportPageSize = 20

export type ReportPage = {
  reports: FeatureReport[]
  // Reports in this list across every page.
  total: number
}

export type InboxPage = ReportPage & {
  // Pending reports, whichever tab is open, for the inbox heading.
  pendingTotal: number
}

export const emptyInboxPage: InboxPage = { reports: [], total: 0, pendingTotal: 0 }

/** How many pages a list of `total` reports takes; an empty list still has one. */
export const pageCount = (total: number) => Math.max(1, Math.ceil(total / reportPageSize))

/** The first and last row (inclusive) of a zero-based page. */
export const pageRange = (page: number) => [page * reportPageSize, page * reportPageSize + reportPageSize - 1] as const

const time = (value: string | null | undefined) => (value ? Date.parse(value) : 0)

/**
 * Pending reports oldest first, so the longest wait is reviewed first;
 * reviewed ones most recently reviewed first. The database orders them the same way.
 */
export function sortInboxReports(reports: FeatureReport[], tab: InboxTab): FeatureReport[] {
  return tab === 'pending'
    ? reports.filter((report) => report.reviewStatus === 'pending')
      .sort((a, b) => time(a.submittedAt) - time(b.submittedAt))
    : reports.filter((report) => report.reviewStatus !== 'pending')
      .sort((a, b) => time(b.reviewedAt) - time(a.reviewedAt) || time(b.submittedAt) - time(a.submittedAt))
}

/** One page of a list held in memory (demo mode). */
export function pageOf(reports: FeatureReport[], page: number): FeatureReport[] {
  const [from, to] = pageRange(page)
  return reports.slice(from, to + 1)
}
