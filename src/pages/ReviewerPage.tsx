import { useRef } from 'react'
import type { FormNotice } from '../components/AuthPage'
import { Pager } from '../components/Pager'
import { ReviewReportItem, type DisplayFeature, type ReviewHandler } from '../components/ReviewReportItem'
import type { DemoBuilding } from '../data/buildings'
import type { InboxPage, InboxTab } from '../lib/reportPages'

type ReviewerPageProps = {
  canReview: boolean
  demoMode: boolean
  email: string | undefined
  tab: InboxTab
  page: number
  view: InboxPage
  loading: boolean
  buildings: DemoBuilding[]
  displayFeature: DisplayFeature
  reviewingReportId: string | null
  message: FormNotice | null
  onTabChange: (tab: InboxTab) => void
  onPageChange: (page: number) => void
  onReview: ReviewHandler
  onNavigate: (route: string) => void
}

const tabLabels: Record<InboxTab, string> = { pending: 'Pending', reviewed: 'Reviewed' }

export function ReviewerPage({
  canReview,
  demoMode,
  email,
  tab,
  page,
  view,
  loading,
  buildings,
  displayFeature,
  reviewingReportId,
  message,
  onTabChange,
  onPageChange,
  onReview,
  onNavigate,
}: ReviewerPageProps) {
  const listRef = useRef<HTMLDivElement>(null)

  if (!canReview) {
    return (
      <section className="reviewer-page" aria-labelledby="reviewer-title">
        <div className="reviewer-denied" role="status">
          <h1 id="reviewer-title">This account is not a reviewer</h1>
          <p>You are signed in, but this account has not been given the reviewer role. Ask an EntryAtlas admin to add it.</p>
          <button className="button" type="button" onClick={() => onNavigate('directory')}>Back to directory</button>
        </div>
      </section>
    )
  }

  // After a page change, start reading from the top of the new page.
  function changePage(nextPage: number) {
    onPageChange(nextPage)
    listRef.current?.focus()
  }

  const pendingCount = view.pendingTotal
  return (
    <section className="reviewer-page" aria-labelledby="reviewer-title">
      <div className="reviewer-page-heading">
        <div>
          <p className="eyebrow">{demoMode ? 'Demo reviewer, saved only in this browser' : `Signed in as ${email ?? ''}`}</p>
          <h1 id="reviewer-title">Reviewer inbox</h1>
          <p className="reviewer-note">
            {pendingCount === 1 ? '1 report is' : `${pendingCount} reports are`} waiting for review. Accept a report to publish it as <strong>Reported</strong>. Mark it <strong>Verified</strong> only after you have checked it yourself, and say how in your note. To reject one, give a reason: the person who sent it will see it.
          </p>
        </div>
        <button className="button" type="button" onClick={() => onNavigate('directory')}>Back to directory</button>
      </div>
      {message && (
        <p className={`notice notice--${message.tone}`} role={message.tone === 'error' ? 'alert' : 'status'}>{message.text}</p>
      )}
      <div className="list-tabs" role="group" aria-label="Which reports to show">
        {(['pending', 'reviewed'] as const).map((item) => (
          <button key={item} type="button" aria-pressed={tab === item} onClick={() => onTabChange(item)}>
            {tabLabels[item]}
            {item === 'pending' && <span className="list-tab-count">{pendingCount}</span>}
          </button>
        ))}
      </div>
      <div className="report-list-region" ref={listRef} tabIndex={-1} aria-label={`${tabLabels[tab]} reports`} aria-busy={loading}>
        <ReportList tab={tab} view={view} loading={loading} buildings={buildings} displayFeature={displayFeature} reviewingReportId={reviewingReportId} onReview={onReview} />
      </div>
      <Pager label={`${tabLabels[tab]} report pages`} page={page} total={view.total} onChange={changePage} />
    </section>
  )
}

function ReportList({
  tab,
  view,
  loading,
  buildings,
  displayFeature,
  reviewingReportId,
  onReview,
}: Pick<ReviewerPageProps, 'tab' | 'view' | 'loading' | 'buildings' | 'displayFeature' | 'reviewingReportId' | 'onReview'>) {
  if (view.reports.length === 0) {
    if (loading) {
      return <p className="list-loading" role="status">Loading reports…</p>
    }
    return (
      <div className="empty-state" role="status">
        <p className="empty-state-title">{tab === 'pending' ? 'No reports to review' : 'No reviewed reports yet'}</p>
        <p>{tab === 'pending' ? 'New corrections from visitors will appear here as they come in.' : 'Reports you accept, verify or reject will be listed here.'}</p>
      </div>
    )
  }

  return (
    <ul className="review-report-list">
      {view.reports.map((report) => (
        <ReviewReportItem
          key={report.id}
          report={report}
          buildings={buildings}
          displayFeature={displayFeature}
          busy={reviewingReportId !== null}
          onReview={onReview}
        />
      ))}
    </ul>
  )
}
