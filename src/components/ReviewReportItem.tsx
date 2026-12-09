import { useState, type FormEvent } from 'react'
import type { DemoBuilding } from '../data/buildings'
import type { ReviewDecision, ReviewerCheck } from '../lib/entryAtlasData'
import { accessValueLabels, formatDate, reviewStatusLabels } from '../lib/labels'
import type { FeatureReport } from './FeatureReportForm'

export type ReviewHandler = (reportId: string, decision: ReviewDecision, check: ReviewerCheck) => Promise<void>

type ReviewReportItemProps = {
  report: FeatureReport
  buildings: DemoBuilding[]
  busy: boolean
  onReview: ReviewHandler
}

export function ReviewReportItem({ report, buildings, busy, onReview }: ReviewReportItemProps) {
  const [verificationNote, setVerificationNote] = useState('')
  const [verificationUrl, setVerificationUrl] = useState('')
  const building = buildings.find((item) => item.id === report.buildingId)
  const entrance = building?.entrances.find((item) => item.id === report.entranceId)
  const buildingName = building?.name ?? 'Unknown building'
  const entranceName = entrance?.label ?? 'Entrance'
  // An unchecked report must not replace a Verified value; the database enforces this too.
  const featureIsVerified = entrance?.features.some(
    (feature) => feature.key === report.featureKey && feature.status === 'verified',
  ) ?? false
  const submittedDate = formatDate(report.submittedAt)
  const noteFieldId = `verification-note-${report.id}`
  const urlFieldId = `verification-url-${report.id}`
  const titleId = `report-title-${report.id}`
  const placeId = `report-place-${report.id}`
  // Each button says which feature and building it acts on, so a screen
  // reader does not hear "Accept as Reported" many times with no context.
  const describedBy = `${titleId} ${placeId}`
  const hasNote = verificationNote.trim().length > 0
  const check = { note: verificationNote, url: verificationUrl }

  function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!busy && hasNote) void onReview(report.id, 'verified', check)
  }

  return (
    <li className="review-report" aria-busy={busy}>
      <div className="review-report-head">
        <div>
          <h2 className="review-report-title" id={titleId}>{report.featureLabel}</h2>
          <p className="review-report-place" id={placeId}>{buildingName}, {entranceName}</p>
          <p className="review-report-date">Submitted {submittedDate}</p>
        </div>
        <span className={`review-status review-status--${report.reviewStatus}`}>{reviewStatusLabels[report.reviewStatus]}</span>
      </div>
      <dl className="review-report-details">
        <div><dt>Reported value</dt><dd>{accessValueLabels[report.suggestedValue]}</dd></div>
        <div><dt>What they saw</dt><dd>{report.message}</dd></div>
        {report.sourceDescription && <div><dt>Their source</dt><dd>{report.sourceDescription}</dd></div>}
        {report.sourceUrl && <div><dt>Their link</dt><dd><a href={report.sourceUrl} target="_blank" rel="noreferrer">Open the reporter's source link</a></dd></div>}
        {report.verificationNote && <div><dt>Reviewer's note</dt><dd>{report.verificationNote}</dd></div>}
        {report.verificationUrl && <div><dt>Reviewer's link</dt><dd><a href={report.verificationUrl} target="_blank" rel="noreferrer">Open the reviewer's check link</a></dd></div>}
      </dl>
      {report.reviewStatus === 'superseded' && (
        <p className="review-report-note">Closed because another report on this feature was applied first.</p>
      )}
      {featureIsVerified && report.reviewStatus === 'pending' && (
        <p className="review-report-note">This feature is already Verified, so the report can't be accepted as Reported. Mark it Verified after your own check, or reject it.</p>
      )}
      {report.reviewStatus === 'pending' && (
        <form className="review-check" onSubmit={verify}>
          <label htmlFor={noteFieldId}>Your verification note <span>needed to mark Verified</span></label>
          <textarea
            id={noteFieldId}
            value={verificationNote}
            maxLength={1000}
            disabled={busy}
            placeholder="What you checked yourself, and how. For example: visited the side door on 8 Dec and measured the ramp."
            onChange={(event) => setVerificationNote(event.target.value)}
          />
          <label htmlFor={urlFieldId}>Link to your evidence <span>optional</span></label>
          <input
            id={urlFieldId}
            type="url"
            inputMode="url"
            value={verificationUrl}
            maxLength={2000}
            disabled={busy}
            placeholder="https://"
            onChange={(event) => setVerificationUrl(event.target.value)}
          />
          <div className="review-actions">
            <button className="button button--primary" type="button" aria-describedby={describedBy} disabled={busy || featureIsVerified} onClick={() => void onReview(report.id, 'reported', check)}>Accept as Reported</button>
            <button className="button" type="submit" aria-describedby={describedBy} disabled={busy || !hasNote}>Mark Verified</button>
            <button className="button button--quiet" type="button" aria-describedby={describedBy} disabled={busy} onClick={() => void onReview(report.id, 'rejected', check)}>Reject report</button>
            {busy && <span className="review-saving" role="status">Saving…</span>}
          </div>
        </form>
      )}
    </li>
  )
}
