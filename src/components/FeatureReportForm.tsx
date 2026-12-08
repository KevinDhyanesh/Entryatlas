import { useState, type FormEvent } from 'react'
import type { AccessValue } from '../data/buildings'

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
  const [suggestedValue, setSuggestedValue] = useState<AccessValue>('yes')
  const [message, setMessage] = useState('')
  const [sourceDescription, setSourceDescription] = useState('')
  const [sourceUrl, setSourceUrl] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const cleanedMessage = message.trim()
    const selectedFeature = features.find((feature) => feature.key === featureKey)
    const cleanedSourceUrl = sourceUrl.trim()
    if (!selectedFeature || !cleanedMessage) return
    if (cleanedSourceUrl && !/^https?:\/\//i.test(cleanedSourceUrl)) {
      setErrorMessage('Enter a full link starting with https:// or http://.')
      return
    }

    setSubmitting(true)
    setSubmitted(false)
    setErrorMessage('')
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
      setSuggestedValue('yes')
      setFeatureKey(features[0]?.key ?? '')
      setSubmitted(true)
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'The report could not be sent. Try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form className="feature-report-form" onSubmit={handleSubmit}>
      <p className="form-intro">
        A reviewer reads every report. This page stays the same until they act on it.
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
      >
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
        maxLength={500}
        placeholder="For example: the side door has a push-button opener on the left"
        required
      />

      <label htmlFor={`${entranceId}-report-source`}>How you know <span>optional</span></label>
      <input
        id={`${entranceId}-report-source`}
        type="text"
        value={sourceDescription}
        onChange={(event) => setSourceDescription(event.target.value)}
        maxLength={240}
        placeholder="For example: visited on 2 December"
      />

      <label htmlFor={`${entranceId}-report-source-url`}>Link to a source <span>optional</span></label>
      <input
        id={`${entranceId}-report-source-url`}
        type="url"
        value={sourceUrl}
        onChange={(event) => setSourceUrl(event.target.value)}
        placeholder="https://"
      />

      <button className="button button--primary" type="submit" disabled={submitting}>
        {submitting ? 'Sending…' : 'Send for review'}
      </button>

      {errorMessage && <p className="notice notice--error" role="alert">{errorMessage}</p>}
      {submitted && (
        <p className="notice notice--success" role="status">
          Report sent. It stays pending until a reviewer checks it, so this page will not change yet.
        </p>
      )}
    </form>
  )
}
