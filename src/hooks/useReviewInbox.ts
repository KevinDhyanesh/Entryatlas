import { useEffect, useRef, useState } from 'react'
import type { FormNotice } from '../components/AuthPage'
import type { FeatureReport } from '../components/FeatureReportForm'
import type { DemoFeature } from '../data/buildings'
import {
  applyDemoReview,
  createDemoReport,
  featureWithDemoReport,
  loadFeatureReports,
  saveFeatureReports,
  type NewReport,
} from '../lib/demoReports'
import {
  loadReviewerReports,
  reviewSharedReport,
  submitSharedReport,
  type ReviewDecision,
  type ReviewerCheck,
} from '../lib/entryAtlasData'
import { friendlyErrorMessage } from '../lib/friendlyError'
import { supabase, supabaseConfigured } from '../lib/supabaseClient'

/**
 * Correction reports: submitting them, and the reviewer inbox. With Supabase
 * the database holds them; in demo mode they stay in this browser.
 */
export function useReviewInbox(refreshDirectory: () => Promise<void>) {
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

  async function reviewReport(reportId: string, decision: ReviewDecision, check: ReviewerCheck) {
    if (reviewInFlightRef.current) return
    reviewInFlightRef.current = true
    setReviewingReportId(reportId)
    try {
      if (supabaseConfigured) {
        try {
          await reviewSharedReport(reportId, decision, check)
          await refreshDirectory()
          setFeatureReports(await loadReviewerReports())
          setReviewerMessage({ tone: 'success', text: 'Review saved to the shared directory.' })
        } catch (error) {
          setReviewerMessage({ tone: 'error', text: friendlyErrorMessage(error, 'The review could not be saved. Try again.') })
        }
        return
      }

      const note = check.note.trim() || null
      const url = check.url.trim() || null
      if (decision === 'verified' && !note) {
        setReviewerMessage({ tone: 'error', text: 'Add your own verification note before marking this Verified.' })
        return
      }
      setFeatureReports((reports) => applyDemoReview(reports, reportId, decision, note, url))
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

  return {
    featureReports,
    setFeatureReports,
    reviewerMessage,
    setReviewerMessage,
    reviewingReportId,
    reviewReport,
    submitReport,
    displayFeature,
  }
}

/** Reloads the reviewer inbox whenever a report changes, while the person is a reviewer. */
export function useReviewQueueUpdates(
  reviewerAccess: boolean,
  setFeatureReports: (reports: FeatureReport[]) => void,
  setReviewerMessage: (message: FormNotice | null) => void,
) {
  useEffect(() => {
    if (!supabase || !reviewerAccess) return
    const client = supabase
    let active = true
    const reloadQueue = () => {
      void loadReviewerReports()
        .then((reports) => { if (active) setFeatureReports(reports) })
        .catch((error: unknown) => {
          if (active) setReviewerMessage({ tone: 'error', text: friendlyErrorMessage(error, 'Could not refresh the report inbox. Reload the page to try again.') })
        })
    }
    const channel = client
      .channel('entryatlas-review-reports')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'correction_reports' }, reloadQueue)
      .subscribe()
    return () => {
      active = false
      void client.removeChannel(channel)
    }
  }, [reviewerAccess, setFeatureReports, setReviewerMessage])
}
