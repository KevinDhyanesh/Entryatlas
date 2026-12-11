import { useState, type FormEvent } from 'react'
import type { DemoBuilding, DemoFeature } from '../data/buildings'
import type { ReviewDecision, ReviewerCheck } from '../lib/entryAtlasData'
import { accessValueLabels, formatDate, reviewStatusLabels } from '../lib/labels'
import { EvidenceMark } from './EvidenceMark'
import type { FeatureReport } from './FeatureReportForm'

export type ReviewHandler = (reportId: string, decision: ReviewDecision, check: ReviewerCheck) => Promise<unknown>

export type DisplayFeature = (buildingId: string, entranceId: string, feature: DemoFeature) => DemoFeature

type ReviewReportItemProps = {
  report: FeatureReport
  buildings: DemoBuilding[]
  displayFeature: DisplayFeature
  busy: boolean
  onReview: ReviewHandler
}

/** A value and how sure the directory is about it, for example "Not recorded" + Unknown. */
function ValueWithEvidence({ value, status }: Pick<DemoFeature, 'value' | 'status'>) {
  return (
    <span className="review-value">
      <span className="review-value-text">{accessValueLabels[value ?? 'unknown']}</span>
      <EvidenceMark status={status} />
    </span>
  )
}

export function ReviewReportItem({ report, buildings, displayFeature, busy, onReview }: ReviewReportItemProps) {
  const [verificationNote, setVerificationNote] = useState('')
  const [verificationUrl, setVerificationUrl] = useState('')
  const [rejectionReason, setRejectionReason] = useState('')
  const building = buildings.find((item) => item.id === report.buildingId)
  const entrance = building?.entrances.find((item) => item.id === report.entranceId)
  const buildingName = building?.name ?? 'Unknown building'
  const entranceName = entrance?.label ?? 'Entrance'
  const storedFeature = entrance?.features.find((feature) => feature.key === report.featureKey)
  // What the directory shows for this feature right now.
  const currentFeature = storedFeature ? displayFeature(report.buildingId, report.entranceId, storedFeature) : null
  const pending = report.reviewStatus === 'pending'
  // An unchecked report must not replace a Verified value; the database enforces this too.
  const featureIsVerified = currentFeature?.status === 'verified'
  const sameAsCurrent = currentFeature !== null
    && currentFeature.status !== 'unknown'
    && (currentFeature.value ?? 'unknown') === report.suggestedValue
  const submittedDate = formatDate(report.submittedAt)
  const noteFieldId = `verification-note-${report.id}`
  const urlFieldId = `verification-url-${report.id}`
  const reasonFieldId = `rejection-reason-${report.id}`
  const titleId = `report-title-${report.id}`
  const placeId = `report-place-${report.id}`
  // Each button says which feature and building it acts on, so a screen
  // reader does not hear "Accept as Reported" many times with no context.
  const describedBy = `${titleId} ${placeId}`
  const hasNote = verificationNote.trim().length > 0
  const hasReason = rejectionReason.trim().length > 0
  const check = { note: verificationNote, url: verificationUrl, reason: rejectionReason }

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
          <p className="review-report-date">
            Submitted {submittedDate}
            {report.reviewedAt && !pending && <>, reviewed {formatDate(report.reviewedAt)}</>}
          </p>
        </div>
        <span className={`review-status review-status--${report.reviewStatus}`}>{reviewStatusLabels[report.reviewStatus]}</span>
      </div>
      <dl className="review-compare">
        {pending && (
          <div className="review-compare-current">
            <dt>In the directory now</dt>
            <dd>{currentFeature ? <ValueWithEvidence value={currentFeature.value} status={currentFeature.status} /> : 'This feature is no longer listed'}</dd>
          </div>
        )}
        {!pending && report.previousValue && report.previousStatus && (
          <div className="review-compare-current">
            <dt>Before this review</dt>
            <dd><ValueWithEvidence value={report.previousValue} status={report.previousStatus} /></dd>
          </div>
        )}
        <div className="review-compare-suggested">
          <dt>Suggested value</dt>
          <dd><span className="review-value-text">{accessValueLabels[report.suggestedValue]}</span></dd>
        </div>
      </dl>
      {pending && sameAsCurrent && (
        <p className="review-report-hint">The directory already shows this value. Accepting the report updates only the evidence and its source.</p>
      )}
      <dl className="review-report-details">
        <div><dt>What they saw</dt><dd>{report.message}</dd></div>
        {report.sourceDescription && <div><dt>Their source</dt><dd>{report.sourceDescription}</dd></div>}
        {report.sourceUrl && <div><dt>Their link</dt><dd><a href={report.sourceUrl} target="_blank" rel="noreferrer">Open the reporter's source link</a></dd></div>}
        {report.verificationNote && <div><dt>Reviewer's note</dt><dd>{report.verificationNote}</dd></div>}
        {report.verificationUrl && <div><dt>Reviewer's link</dt><dd><a href={report.verificationUrl} target="_blank" rel="noreferrer">Open the reviewer's check link</a></dd></div>}
        {report.rejectionReason && <div><dt>Reason for rejecting</dt><dd>{report.rejectionReason}</dd></div>}
      </dl>
      {report.reviewStatus === 'superseded' && (
        <p className="review-report-note">Closed because another report on this feature was applied first.</p>
      )}
      {featureIsVerified && pending && (
        <p className="review-report-note">This feature is already Verified, so the report can't be accepted as Reported. Mark it Verified after your own check, or reject it.</p>
      )}
      {pending && (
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
          <label htmlFor={reasonFieldId}>Reason for rejecting <span>needed to reject; the person who sent it will see this</span></label>
          <input
            id={reasonFieldId}
            type="text"
            value={rejectionReason}
            maxLength={500}
            disabled={busy}
            placeholder="For example: the ramp was still there when I checked on 10 Dec."
            onChange={(event) => setRejectionReason(event.target.value)}
          />
          <div className="review-actions">
            <button className="button button--primary" type="button" aria-describedby={describedBy} disabled={busy || featureIsVerified} onClick={() => void onReview(report.id, 'reported', check)}>Accept as Reported</button>
            <button className="button" type="submit" aria-describedby={describedBy} disabled={busy || !hasNote}>Mark Verified</button>
            <button className="button button--quiet" type="button" aria-describedby={describedBy} disabled={busy || !hasReason} onClick={() => void onReview(report.id, 'rejected', check)}>Reject report</button>
            {busy && <span className="review-saving" role="status">Saving…</span>}
          </div>
        </form>
      )}
    </li>
  )
}
