// Demo mode (no Supabase settings) keeps reports and reviews in this browser.
// These helpers are the demo-mode stand-ins for what the database does.
import type { DemoFeature } from '../data/buildings'
import type { FeatureReport } from '../components/FeatureReportForm'
import type { ReviewDecision } from './entryAtlasData'
import { pageOf, sortInboxReports, type InboxPage, type InboxTab, type ReportPage } from './reportPages'

export const demoReportsStorageKey = 'entryatlas-feature-reports'

export type NewReport = Pick<
  FeatureReport,
  'featureKey' | 'featureLabel' | 'suggestedValue' | 'message' | 'sourceDescription' | 'sourceUrl'
>

export function normalizeFeatureReport(value: unknown): FeatureReport | null {
  if (typeof value !== 'object' || value === null) return null

  const report = value as Record<string, unknown>
  if (
    typeof report.id !== 'string' ||
    typeof report.buildingId !== 'string' ||
    typeof report.entranceId !== 'string' ||
    typeof report.featureLabel !== 'string' ||
    typeof report.message !== 'string' ||
    !['pending', 'accepted', 'reported', 'verified', 'rejected', 'superseded'].includes(String(report.reviewStatus))
  ) return null

  const featureKey = typeof report.featureKey === 'string'
    ? report.featureKey
    : report.featureLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  const oldStatus = String(report.reviewStatus)
  return {
    id: report.id,
    buildingId: report.buildingId,
    entranceId: report.entranceId,
    featureKey,
    featureLabel: report.featureLabel,
    suggestedValue: ['yes', 'no', 'limited', 'unknown'].includes(String(report.suggestedValue))
      ? report.suggestedValue as FeatureReport['suggestedValue']
      : 'yes',
    message: report.message,
    sourceDescription: typeof report.sourceDescription === 'string' ? report.sourceDescription : null,
    sourceUrl: typeof report.sourceUrl === 'string' ? report.sourceUrl : null,
    reviewStatus: oldStatus === 'accepted' ? 'reported' : oldStatus as FeatureReport['reviewStatus'],
    submittedAt: typeof report.submittedAt === 'string' ? report.submittedAt : new Date().toISOString(),
    reviewedAt: typeof report.reviewedAt === 'string' ? report.reviewedAt : null,
    verificationNote: typeof report.verificationNote === 'string' ? report.verificationNote : null,
    verificationUrl: typeof report.verificationUrl === 'string' ? report.verificationUrl : null,
    supersededBy: typeof report.supersededBy === 'string' ? report.supersededBy : null,
    rejectionReason: typeof report.rejectionReason === 'string' ? report.rejectionReason : null,
    previousValue: ['yes', 'no', 'limited', 'unknown'].includes(String(report.previousValue))
      ? report.previousValue as FeatureReport['suggestedValue']
      : null,
    previousStatus: ['verified', 'reported', 'unknown'].includes(String(report.previousStatus))
      ? report.previousStatus as NonNullable<FeatureReport['previousStatus']>
      : null,
  }
}

export function parseFeatureReports(savedReports: string | null): FeatureReport[] {
  if (!savedReports) return []
  try {
    const parsedReports: unknown = JSON.parse(savedReports)
    return Array.isArray(parsedReports)
      ? parsedReports.map(normalizeFeatureReport).filter((report): report is FeatureReport => report !== null)
      : []
  } catch {
    return []
  }
}

export function loadFeatureReports(): FeatureReport[] {
  try {
    return parseFeatureReports(window.localStorage.getItem(demoReportsStorageKey))
  } catch {
    return []
  }
}

export function saveFeatureReports(reports: FeatureReport[]) {
  try {
    window.localStorage.setItem(demoReportsStorageKey, JSON.stringify(reports))
  } catch {
    console.warn('Could not save reports in this browser.')
  }
}

export function createDemoReport(
  buildingId: string,
  entranceId: string,
  report: NewReport,
  now = new Date().toISOString(),
): FeatureReport {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    buildingId,
    entranceId,
    ...report,
    reviewStatus: 'pending',
    submittedAt: now,
    reviewedAt: null,
  }
}

export type DemoReview = {
  note: string | null
  url: string | null
  // Required for Rejected; checked by the caller, as the database does.
  reason: string | null
  // The feature as the directory showed it before this review.
  previous?: Pick<DemoFeature, 'value' | 'status'> | null
}

/**
 * Applies a reviewer decision to a pending report. Applying it (Reported or
 * Verified) closes the other pending reports on the same feature.
 */
export function applyDemoReview(
  reports: FeatureReport[],
  reportId: string,
  decision: ReviewDecision,
  review: DemoReview,
  now = new Date().toISOString(),
): FeatureReport[] {
  const reviewed = reports.find((report) => report.id === reportId && report.reviewStatus === 'pending')
  if (!reviewed) return reports
  const applied = decision !== 'rejected'
  return reports.map((report) => {
    if (report.id === reportId) {
      return {
        ...report,
        reviewStatus: decision,
        reviewedAt: now,
        verificationNote: review.note,
        verificationUrl: review.url,
        rejectionReason: applied ? null : review.reason,
        previousValue: applied ? review.previous?.value ?? null : null,
        previousStatus: applied ? review.previous?.status ?? null : null,
      }
    }
    if (
      applied &&
      report.reviewStatus === 'pending' &&
      report.entranceId === reviewed.entranceId &&
      report.featureKey === reviewed.featureKey
    ) {
      return { ...report, reviewStatus: 'superseded', reviewedAt: now, supersededBy: reportId }
    }
    return report
  })
}

/** One page of the demo reviewer inbox, ordered as the database orders it. */
export function demoInboxPage(reports: FeatureReport[], tab: InboxTab, page: number): InboxPage {
  const list = sortInboxReports(reports, tab)
  return {
    reports: pageOf(list, page),
    total: list.length,
    pendingTotal: reports.filter((report) => report.reviewStatus === 'pending').length,
  }
}

/** Demo mode has no accounts, so "My reports" is every report sent from this browser. */
export function demoMyReportsPage(reports: FeatureReport[], page: number): ReportPage {
  const list = [...reports].sort((a, b) => Date.parse(b.submittedAt) - Date.parse(a.submittedAt))
  return { reports: pageOf(list, page), total: list.length }
}

/** The feature as shown, with an accepted demo report filling in an Unknown row. */
export function featureWithDemoReport(
  reports: FeatureReport[],
  buildingId: string,
  entranceId: string,
  originalFeature: DemoFeature,
): DemoFeature {
  if (originalFeature.status !== 'unknown') return originalFeature
  const reviewedReport = reports.find(
    (report) =>
      report.buildingId === buildingId &&
      report.entranceId === entranceId &&
      report.featureKey === originalFeature.key &&
      ['reported', 'verified'].includes(report.reviewStatus),
  )
  if (!reviewedReport) return originalFeature
  return {
    ...originalFeature,
    status: reviewedReport.reviewStatus === 'verified' ? 'verified' : 'reported',
    value: reviewedReport.suggestedValue,
    observation: reviewedReport.message,
    sourceDescription: reviewedReport.sourceDescription,
    sourceUrl: reviewedReport.sourceUrl,
    verificationNote: reviewedReport.reviewStatus === 'verified' ? reviewedReport.verificationNote : null,
    verificationUrl: reviewedReport.reviewStatus === 'verified' ? reviewedReport.verificationUrl : null,
    reportedAt: reviewedReport.reviewedAt,
    checkedAt: reviewedReport.reviewStatus === 'verified' ? reviewedReport.reviewedAt : null,
  }
}
