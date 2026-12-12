import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormNotice } from '../components/AuthPage'
import type { FeatureReport } from '../components/FeatureReportForm'
import type { DemoBuilding, DemoFeature } from '../data/buildings'
import {
  applyDemoReview,
  createDemoReport,
  demoInboxPage,
  demoMyReportsPage,
  featureWithDemoReport,
  loadFeatureReports,
  saveFeatureReports,
  type NewReport,
} from '../lib/demoReports'
import {
  loadMyReports,
  loadReviewerReports,
  reviewSharedReport,
  submitSharedReport,
  type ReviewDecision,
  type ReviewerCheck,
} from '../lib/entryAtlasData'
import { friendlyErrorMessage } from '../lib/friendlyError'
import { emptyInboxPage, pageCount, type InboxPage, type InboxTab, type ReportPage } from '../lib/reportPages'
import { supabase, supabaseConfigured } from '../lib/supabaseClient'

/**
 * Correction reports: submitting them and reviewing them. With Supabase the
 * database holds them; in demo mode they stay in this browser.
 */
export function useReviewInbox(refreshDirectory: () => Promise<void>, buildings: DemoBuilding[]) {
  // Demo mode only: every report sent from this browser.
  const [featureReports, setFeatureReports] = useState<FeatureReport[]>(loadFeatureReports)
  const [reviewerMessage, setReviewerMessage] = useState<FormNotice | null>(null)
  // The report whose review is being saved. The ref blocks a second click
  // before React re-renders; the state disables the buttons.
  const [reviewingReportId, setReviewingReportId] = useState<string | null>(null)
  const reviewInFlightRef = useRef(false)

  useEffect(() => {
    if (supabaseConfigured) return
    saveFeatureReports(featureReports)
  }, [featureReports])

  /** Saves a decision. Resolves to true when it was saved. */
  async function reviewReport(reportId: string, decision: ReviewDecision, check: ReviewerCheck): Promise<boolean> {
    if (reviewInFlightRef.current) return false
    reviewInFlightRef.current = true
    setReviewingReportId(reportId)
    try {
      if (supabaseConfigured) {
        try {
          await reviewSharedReport(reportId, decision, check)
          await refreshDirectory()
          setReviewerMessage({ tone: 'success', text: decision === 'rejected' ? 'Report rejected. The person who sent it can see your reason.' : 'Review saved to the shared directory.' })
          return true
        } catch (error) {
          setReviewerMessage({ tone: 'error', text: friendlyErrorMessage(error, 'The review could not be saved. Try again.') })
          return false
        }
      }

      const note = check.note.trim() || null
      const url = check.url.trim() || null
      const reason = check.reason.trim() || null
      if (decision === 'verified' && !note) {
        setReviewerMessage({ tone: 'error', text: 'Add your own verification note before marking this Verified.' })
        return false
      }
      if (decision === 'rejected' && !reason) {
        setReviewerMessage({ tone: 'error', text: 'Say why you are rejecting this report. The person who sent it will see your reason.' })
        return false
      }
      const report = featureReports.find((item) => item.id === reportId)
      const previous = report ? currentDemoFeature(report) : null
      setFeatureReports((reports) => applyDemoReview(reports, reportId, decision, { note, url, reason, previous }))
      setReviewerMessage({ tone: 'success', text: decision === 'rejected' ? 'Report rejected.' : 'Review saved in this browser.' })
      return true
    } finally {
      reviewInFlightRef.current = false
      setReviewingReportId(null)
    }
  }

  async function submitReport(buildingId: string, entranceId: string, report: NewReport) {
    if (supabaseConfigured) {
      await submitSharedReport({ ...report, buildingId, entranceId })
      return
    }
    setFeatureReports((reports) => [...reports, createDemoReport(buildingId, entranceId, report)])
  }

  function displayFeature(buildingId: string, entranceId: string, feature: DemoFeature): DemoFeature {
    if (supabaseConfigured) return feature
    return featureWithDemoReport(featureReports, buildingId, entranceId, feature)
  }

  function currentDemoFeature(report: FeatureReport): DemoFeature | null {
    const feature = buildings
      .find((building) => building.id === report.buildingId)
      ?.entrances.find((entrance) => entrance.id === report.entranceId)
      ?.features.find((item) => item.key === report.featureKey)
    return feature ? displayFeature(report.buildingId, report.entranceId, feature) : null
  }

  return {
    featureReports,
    reviewerMessage,
    setReviewerMessage,
    reviewingReportId,
    reviewReport,
    submitReport,
    displayFeature,
  }
}

/** Keeps `page` inside the list once its total is known, for example after the last report on the last page is reviewed. */
function useClampedPage(total: number, page: number, setPage: (page: number) => void) {
  useEffect(() => {
    const lastPage = pageCount(total) - 1
    if (page > lastPage) setPage(lastPage)
  }, [total, page, setPage])
}

type ReviewQueueOptions = {
  // A signed-in reviewer with Supabase, or anyone in demo mode.
  enabled: boolean
  demoReports: FeatureReport[]
  setReviewerMessage: (message: FormNotice | null) => void
}

/**
 * One page of the reviewer inbox: the Pending or Reviewed tab. With Supabase
 * it reloads whenever a report changes; in demo mode it reads this browser's reports.
 */
export function useReviewQueue({ enabled, demoReports, setReviewerMessage }: ReviewQueueOptions) {
  const [tab, setTabState] = useState<InboxTab>('pending')
  const [page, setPage] = useState(0)
  const [sharedPage, setSharedPage] = useState<InboxPage>(emptyInboxPage)
  const [loading, setLoading] = useState(false)
  // Each load gets a number; a slower, older load must not overwrite a newer one.
  const loadIdRef = useRef(0)

  const reload = useCallback(async () => {
    if (!supabaseConfigured || !enabled) return
    const loadId = ++loadIdRef.current
    setLoading(true)
    try {
      const result = await loadReviewerReports(tab, page)
      if (loadId === loadIdRef.current) setSharedPage(result)
    } catch (error) {
      if (loadId === loadIdRef.current) {
        setReviewerMessage({ tone: 'error', text: friendlyErrorMessage(error, 'Could not load the report inbox. Reload the page to try again.') })
      }
    } finally {
      if (loadId === loadIdRef.current) setLoading(false)
    }
  }, [enabled, tab, page, setReviewerMessage])

  // Load the open page. When the person stops being a reviewer, a load still
  // running must not fill the inbox in again.
  useEffect(() => {
    if (!supabaseConfigured) return
    if (!enabled) {
      loadIdRef.current += 1
      return
    }
    void reload()
  }, [enabled, reload])

  // Reload the open page whenever a report changes.
  useEffect(() => {
    if (!supabase || !enabled) return
    const client = supabase
    const channel = client
      .channel('entryatlas-review-reports')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'correction_reports' }, () => void reload())
      .subscribe()
    return () => {
      void client.removeChannel(channel)
    }
  }, [enabled, reload])

  // Someone who is not (or no longer) a reviewer sees nothing, even for a moment.
  const view = !supabaseConfigured ? demoInboxPage(demoReports, tab, page) : enabled ? sharedPage : emptyInboxPage
  useClampedPage(view.total, page, setPage)

  const setTab = useCallback((nextTab: InboxTab) => {
    setTabState(nextTab)
    setPage(0)
  }, [])

  return { tab, setTab, page, setPage, view, loading: supabaseConfigured && enabled && loading, reload }
}

const noReports: ReportPage = { reports: [], total: 0 }

type MyReportsOptions = {
  // The signed-in user, or null. Demo mode needs no account.
  userId: string | null
  // Only load while "My reports" is open.
  active: boolean
  demoReports: FeatureReport[]
}

/** One page of the reports the signed-in person sent (in demo mode, every report from this browser). */
export function useMyReports({ userId, active, demoReports }: MyReportsOptions) {
  const [page, setPage] = useState(0)
  const [sharedPage, setSharedPage] = useState<ReportPage & { userId: string | null }>({ ...noReports, userId: null })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const loadIdRef = useRef(0)

  const reload = useCallback(async () => {
    if (!supabaseConfigured || !userId || !active) return
    const loadId = ++loadIdRef.current
    setLoading(true)
    setError('')
    try {
      const result = await loadMyReports(userId, page)
      if (loadId === loadIdRef.current) setSharedPage({ ...result, userId })
    } catch (loadError) {
      if (loadId === loadIdRef.current) setError(friendlyErrorMessage(loadError, 'Could not load your reports. Try again.'))
    } finally {
      if (loadId === loadIdRef.current) setLoading(false)
    }
  }, [userId, active, page])

  useEffect(() => {
    if (!supabaseConfigured) return
    if (!userId) {
      loadIdRef.current += 1
      return
    }
    void reload()
  }, [userId, reload])

  // Reports belong to whoever loaded them: after sign-out, show none.
  const view = !supabaseConfigured
    ? demoMyReportsPage(demoReports, page)
    : userId && sharedPage.userId === userId ? sharedPage : noReports
  useClampedPage(view.total, page, setPage)

  return { page, setPage, view, loading: supabaseConfigured && Boolean(userId) && loading, error, reload }
}
