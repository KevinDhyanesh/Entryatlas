import { useRef } from 'react'
import type { FeatureReport } from '../components/FeatureReportForm'
import { Pager } from '../components/Pager'
import type { DemoBuilding } from '../data/buildings'
import { accessValueLabels, formatDate, reviewStatusLabels } from '../lib/labels'
import type { ReportPage } from '../lib/reportPages'

type MyReportsPageProps = {
  demoMode: boolean
  page: number
  view: ReportPage
  loading: boolean
  error: string
  buildings: DemoBuilding[]
  onPageChange: (page: number) => void
  onRetry: () => void
  onNavigate: (route: string) => void
}

/** What happened to a report, in words for the person who sent it. */
export function reportOutcome(report: FeatureReport): string {
  switch (report.reviewStatus) {
    case 'pending':
      return 'Waiting for a reviewer.'
    case 'reported':
      return 'Accepted. The directory now shows your information, marked Reported.'
    case 'verified':
      return 'Accepted and checked by a reviewer. The directory now shows it as Verified.'
    case 'rejected':
      return 'Not accepted.'
    case 'superseded':
      return 'Closed, because a reviewer applied another report on this feature first.'
  }
}

export function MyReportsPage({
  demoMode,
  page,
  view,
  loading,
  error,
  buildings,
  onPageChange,
  onRetry,
  onNavigate,
}: MyReportsPageProps) {
  const listRef = useRef<HTMLDivElement>(null)

  function changePage(nextPage: number) {
    onPageChange(nextPage)
    listRef.current?.focus()
  }

  return (
    <section className="reviewer-page my-reports-page" aria-labelledby="my-reports-title">
      <div className="reviewer-page-heading">
        <div>
          <p className="eyebrow">{demoMode ? 'Demo mode: reports sent from this browser' : 'Your corrections'}</p>
          <h1 id="my-reports-title">My reports</h1>
          <p className="reviewer-note">
            Every correction you have sent, and what a reviewer decided. If a report is not accepted, the reviewer's reason is shown with it.
          </p>
        </div>
        <button className="button" type="button" onClick={() => onNavigate('directory')}>Back to directory</button>
      </div>
      {error && (
        <div className="notice notice--error" role="alert">
          <p>{error}</p>
          <button className="button" type="button" onClick={onRetry}>Try again</button>
        </div>
      )}
      <div className="report-list-region" ref={listRef} tabIndex={-1} aria-label="Your reports" aria-busy={loading}>
        {view.reports.length === 0 ? (
          loading ? <p className="list-loading" role="status">Loading your reports…</p> : !error && (
            <div className="empty-state" role="status">
              <p className="empty-state-title">You have not sent any reports yet</p>
              <p>Open a building in the directory and use "Suggest a correction" when something is missing or wrong.</p>
              <button className="button" type="button" onClick={() => onNavigate('directory')}>Open the directory</button>
            </div>
          )
        ) : (
          <ul className="review-report-list">
            {view.reports.map((report) => <MyReportItem key={report.id} report={report} buildings={buildings} />)}
          </ul>
        )}
      </div>
      <Pager label="Your report pages" page={page} total={view.total} onChange={changePage} />
    </section>
  )
}

function MyReportItem({ report, buildings }: { report: FeatureReport; buildings: DemoBuilding[] }) {
  const building = buildings.find((item) => item.id === report.buildingId)
  const entrance = building?.entrances.find((item) => item.id === report.entranceId)
  return (
    <li className="review-report">
      <div className="review-report-head">
        <div>
          <h2 className="review-report-title">{report.featureLabel}</h2>
          <p className="review-report-place">{building?.name ?? 'Unknown building'}, {entrance?.label ?? 'Entrance'}</p>
          <p className="review-report-date">
            Sent {formatDate(report.submittedAt)}
            {report.reviewedAt && report.reviewStatus !== 'pending' && <>, reviewed {formatDate(report.reviewedAt)}</>}
          </p>
        </div>
        <span className={`review-status review-status--${report.reviewStatus}`}>{reviewStatusLabels[report.reviewStatus]}</span>
      </div>
      <p className="my-report-outcome">{reportOutcome(report)}</p>
      <dl className="review-report-details">
        <div><dt>You suggested</dt><dd>{accessValueLabels[report.suggestedValue]}</dd></div>
        <div><dt>What you saw</dt><dd>{report.message}</dd></div>
        {report.rejectionReason && <div><dt>Reviewer's reason</dt><dd>{report.rejectionReason}</dd></div>}
        {report.reviewStatus === 'verified' && report.verificationNote && <div><dt>How it was checked</dt><dd>{report.verificationNote}</dd></div>}
      </dl>
    </li>
  )
}
