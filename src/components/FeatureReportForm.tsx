import { useState, type FormEvent } from 'react'
import type { AccessValue, EvidenceState } from '../data/buildings'
import { friendlyErrorMessage, reportLimits, validateReportDraft, type ReportField } from '../lib/friendlyError'

export type FeatureReport = {
  id: string
  buildingId: string
  entranceId: string
  featureKey: string
  featureLabel: string
  suggestedValue: AccessValue
  message: string
  sourceDescription: string | null
  sourceUrl: string | null
  reviewStatus: 'pending' | 'reported' | 'verified' | 'rejected' | 'superseded'
  submittedAt: string
  reviewedAt: string | null
  // The reviewer's own check, saved with their decision.
  verificationNote?: string | null
  verificationUrl?: string | null
  // Set when another report on the same feature was applied first.
  supersededBy?: string | null
  // Why a reviewer rejected it. The person who sent it sees this.
  rejectionReason?: string | null
  // What the directory showed just before this report was applied.
  previousValue?: AccessValue | null
  previousStatus?: EvidenceState | null
}

type FeatureReportFormProps = {
  entranceId: string
  features: Array<{ key: string; label: string }>
  onSubmit: (report: {
    featureKey: string
    featureLabel: string
    suggestedValue: AccessValue
    message: string
    sourceDescription: string | null
    sourceUrl: string | null
  }) => void | Promise<void>
}

export function FeatureReportForm({
  entranceId,
  features,
  onSubmit,
}: FeatureReportFormProps) {
  const [featureKey, setFeatureKey] = useState(features[0]?.key ?? '')
  const [suggestedValue, setSuggestedValue] = useState<AccessValue | ''>('')
  const [message, setMessage] = useState('')
  const [sourceDescription, setSourceDescription] = useState('')
  const [sourceUrl, setSourceUrl] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [invalidField, setInvalidField] = useState<ReportField | null>(null)
  const fieldIds: Record<ReportField, string> = {
    value: `${entranceId}-report-value`,
    message: `${entranceId}-report-message`,
    source: `${entranceId}-report-source`,
    sourceUrl: `${entranceId}-report-source-url`,
  }
  const errorId = `${entranceId}-report-error`

  function invalidProps(field: ReportField) {
    return invalidField === field
      ? { 'aria-invalid': true, 'aria-describedby': errorId }
      : {}
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const cleanedMessage = message.trim()
    const selectedFeature = features.find((feature) => feature.key === featureKey)
    const cleanedSourceUrl = sourceUrl.trim()
    setSubmitted(false)
    if (!selectedFeature) {
      setInvalidField(null)
      setErrorMessage('Choose the feature you are reporting on.')
      return
    }
    const problem = validateReportDraft({ suggestedValue, message, sourceDescription, sourceUrl })
    if (problem || !suggestedValue) {
      const field = problem?.field ?? 'value'
      setInvalidField(field)
      setErrorMessage(problem?.message ?? 'Choose what you observed.')
      document.getElementById(fieldIds[field])?.focus()
      return
    }

    setSubmitting(true)
    setErrorMessage('')
    setInvalidField(null)
    try {
      await onSubmit({
        featureKey,
        featureLabel: selectedFeature.label,
        suggestedValue,
        message: cleanedMessage,
        sourceDescription: sourceDescription.trim() || null,
        sourceUrl: cleanedSourceUrl || null,
      })

      setMessage('')
      setSourceDescription('')
      setSourceUrl('')
      setSuggestedValue('')
      setFeatureKey(features[0]?.key ?? '')
      setSubmitted(true)
    } catch (error) {
      setErrorMessage(friendlyErrorMessage(error, 'The report could not be sent. Try again.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form className="feature-report-form" onSubmit={handleSubmit} noValidate>
      <p className="form-intro">
        A reviewer reads every report. This page stays the same until they act on it.
        All fields are needed unless marked optional.
      </p>

      <label htmlFor={`${entranceId}-report-feature`}>Feature</label>
      <select
        id={`${entranceId}-report-feature`}
        value={featureKey}
        onChange={(event) => setFeatureKey(event.target.value)}
        required
      >
        {features.map((feature) => (
          <option key={feature.key} value={feature.key}>
            {feature.label}
          </option>
        ))}
      </select>

      <label htmlFor={`${entranceId}-report-value`}>What did you observe?</label>
      <select
        id={`${entranceId}-report-value`}
        value={suggestedValue}
        onChange={(event) => setSuggestedValue(event.target.value as AccessValue)}
        required
        {...invalidProps('value')}
      >
        <option value="" disabled>Choose one</option>
        <option value="yes">Available</option>
        <option value="no">Not available</option>
        <option value="limited">Limited or conditional</option>
        <option value="unknown">Unable to tell</option>
      </select>

      <label htmlFor={`${entranceId}-report-message`}>What you saw</label>
      <textarea
        id={`${entranceId}-report-message`}
        value={message}
        onChange={(event) => setMessage(event.target.value)}
        rows={3}
        maxLength={reportLimits.messageMax}
        placeholder="For example: the side door has a push-button opener on the left"
        required
        {...invalidProps('message')}
      />

      <label htmlFor={`${entranceId}-report-source`}>How you know <span>optional</span></label>
      <input
        id={`${entranceId}-report-source`}
        type="text"
        value={sourceDescription}
        onChange={(event) => setSourceDescription(event.target.value)}
        maxLength={reportLimits.sourceDescriptionMax}
        placeholder="For example: visited on 2 December"
        {...invalidProps('source')}
      />

      <label htmlFor={`${entranceId}-report-source-url`}>Link to a source <span>optional</span></label>
      <input
        id={`${entranceId}-report-source-url`}
        type="url"
        value={sourceUrl}
        onChange={(event) => setSourceUrl(event.target.value)}
        maxLength={reportLimits.sourceUrlMax}
        inputMode="url"
        placeholder="https://"
        {...invalidProps('sourceUrl')}
      />

      <button className="button button--primary" type="submit" disabled={submitting}>
        {submitting ? 'Sending…' : 'Send for review'}
      </button>

      {errorMessage && <p className="notice notice--error" id={errorId} role="alert">{errorMessage}</p>}
      {submitted && (
        <p className="notice notice--success" role="status">
          Report sent. It stays pending until a reviewer checks it, so this page will not change yet.
        </p>
      )}
    </form>
  )
}
