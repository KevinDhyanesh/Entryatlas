import { IconClockExclamation } from '@tabler/icons-react'
import type { DemoFeature } from '../data/buildings'
import { isReviewDue } from '../lib/freshness'
import { accessValueLabels, formatDate } from '../lib/labels'
import { EvidenceMark } from './EvidenceMark'

/** One feature of an entrance: its answer, evidence status, source and dates. */
export function FeatureRow({ feature }: { feature: DemoFeature }) {
  const accessValueLabel = accessValueLabels[feature.value ?? 'unknown']
  const checkedDate = feature.checkedAt ? formatDate(feature.checkedAt) : null
  const reportedDate = feature.reportedAt ? formatDate(feature.reportedAt) : null
  const reviewedDate = feature.lastReviewedAt ? formatDate(feature.lastReviewedAt) : null
  const reviewDue = isReviewDue(feature)

  return (
    <li className="feature-row">
      <span className="feature-name">{feature.label}</span>
      <span className="feature-status">
        <span className="visually-hidden">Status: </span>
        <EvidenceMark status={feature.status} />
      </span>
      <span className={`feature-value feature-value--${feature.value ?? 'unknown'}`}>{accessValueLabel}</span>
      {feature.observation && <span className="feature-observation">{feature.observation}</span>}
      {reviewDue && (
        <span className="review-due">
          <IconClockExclamation aria-hidden="true" size={18} stroke={1.75} />
          Review due: last looked at more than a year ago, so this may have changed.
        </span>
      )}
      <span className="feature-meta">
        {feature.sourceDescription && <span>Source: {feature.sourceDescription}</span>}
        {feature.sourceUrl && <span><a href={feature.sourceUrl} target="_blank" rel="noreferrer">Source link</a></span>}
        {feature.status === 'verified' && feature.verificationNote && <span>Reviewer's check: {feature.verificationNote}</span>}
        {feature.status === 'verified' && feature.verificationUrl && <span><a href={feature.verificationUrl} target="_blank" rel="noreferrer">Check link</a></span>}
        <span>
          {checkedDate
            ? `Checked ${checkedDate}`
            : reportedDate
              ? `Reported ${reportedDate}${reviewedDate ? `, reviewed ${reviewedDate}` : ''}; not independently checked`
              : 'No check date'}
        </span>
      </span>
    </li>
  )
}
