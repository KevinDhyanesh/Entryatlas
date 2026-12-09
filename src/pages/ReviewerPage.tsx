import type { FormNotice } from '../components/AuthPage'
import type { FeatureReport } from '../components/FeatureReportForm'
import { ReviewReportItem, type ReviewHandler } from '../components/ReviewReportItem'
import type { DemoBuilding } from '../data/buildings'

type ReviewerPageProps = {
  canReview: boolean
  demoMode: boolean
  email: string | undefined
  reports: FeatureReport[]
  buildings: DemoBuilding[]
  reviewingReportId: string | null
  message: FormNotice | null
  onReview: ReviewHandler
  onNavigate: (route: string) => void
}

export function ReviewerPage({
  canReview,
  demoMode,
  email,
  reports,
  buildings,
  reviewingReportId,
  message,
  onReview,
  onNavigate,
}: ReviewerPageProps) {
  const pendingCount = reports.filter((report) => report.reviewStatus === 'pending').length
  return (
    <section className="reviewer-page" aria-labelledby="reviewer-title">
      {!canReview ? (
        <div className="reviewer-denied" role="status">
          <h1 id="reviewer-title">This account is not a reviewer</h1>
          <p>You are signed in, but this account has not been given the reviewer role. Ask an EntryAtlas admin to add it.</p>
          <button className="button" type="button" onClick={() => onNavigate('directory')}>Back to directory</button>
        </div>
      ) : <>
      <div className="reviewer-page-heading">
        <div>
          <p className="eyebrow">{demoMode ? 'Demo reviewer, saved only in this browser' : `Signed in as ${email ?? ''}`}</p>
          <h1 id="reviewer-title">Reviewer inbox</h1>
          <p className="reviewer-note">
            {pendingCount === 1 ? '1 report is' : `${pendingCount} reports are`} waiting for review. Accept a report to publish it as <strong>Reported</strong>. Mark it <strong>Verified</strong> only after you have checked it yourself, and say how in your note.
          </p>
        </div>
        <button className="button" type="button" onClick={() => onNavigate('directory')}>Back to directory</button>
      </div>
      {message && (
        <p className={`notice notice--${message.tone}`} role={message.tone === 'error' ? 'alert' : 'status'}>{message.text}</p>
      )}
      <ReportList reports={reports} buildings={buildings} reviewingReportId={reviewingReportId} onReview={onReview} />
      </>}
    </section>
  )
}

function ReportList({
  reports,
  buildings,
  reviewingReportId,
  onReview,
}: Pick<ReviewerPageProps, 'reports' | 'buildings' | 'reviewingReportId' | 'onReview'>) {
  if (reports.length === 0) {
    return (
      <div className="empty-state" role="status">
        <p className="empty-state-title">No reports to review</p>
        <p>New corrections from visitors will appear here as they come in.</p>
      </div>
    )
  }

  return (
    <ul className="review-report-list">
      {reports.map((report) => (
        <ReviewReportItem
          key={report.id}
          report={report}
          buildings={buildings}
          busy={reviewingReportId !== null}
          onReview={onReview}
        />
      ))}
    </ul>
  )
}
