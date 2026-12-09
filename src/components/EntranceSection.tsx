import { IconDoor } from '@tabler/icons-react'
import type { DemoEntrance, DemoFeature } from '../data/buildings'
import type { NewReport } from '../lib/demoReports'
import { FeatureReportForm } from './FeatureReportForm'
import { FeatureRow } from './FeatureRow'

type EntranceSectionProps = {
  entrance: DemoEntrance
  // Whether this visitor may suggest a correction (signed in, or demo mode).
  canSuggest: boolean
  authReady: boolean
  displayFeature: (feature: DemoFeature) => DemoFeature
  onNavigate: (route: string) => void
  onSubmitReport: (report: NewReport) => Promise<void>
}

export function EntranceSection({
  entrance,
  canSuggest,
  authReady,
  displayFeature,
  onNavigate,
  onSubmitReport,
}: EntranceSectionProps) {
  return (
    <article className="entrance-section" aria-labelledby={`entrance-${entrance.id}`}>
      <div className="entrance-heading">
        <span className="entrance-glyph" aria-hidden="true"><IconDoor size={24} stroke={1.75} /></span>
        <div>
          <h3 id={`entrance-${entrance.id}`}>{entrance.label}</h3>
          <p className="entrance-location">{entrance.locationDescription}</p>
        </div>
      </div>

      <div className="features-heading">
        <h4 className="features-title">What this entrance has</h4>
      </div>
      <ul className="feature-list">
        {entrance.features.map((feature) => (
          <FeatureRow key={feature.key} feature={displayFeature(feature)} />
        ))}
      </ul>

      <details className="correction-disclosure">
        <summary>Suggest a correction</summary>
        {!canSuggest ? (
          <p className="correction-signin">
            {authReady
              ? <>You need an account to suggest a correction, so reviewers can follow up. <a href="#/login" onClick={(event) => { event.preventDefault(); onNavigate('login') }}>Sign in</a> or <a href="#/signup" onClick={(event) => { event.preventDefault(); onNavigate('signup') }}>create an account</a>.</>
              : 'Checking your sign-in…'}
          </p>
        ) : (
        <FeatureReportForm
          entranceId={entrance.id}
          features={entrance.features.map((feature) => ({ key: feature.key, label: feature.label }))}
          onSubmit={onSubmitReport}
        />
        )}
      </details>
    </article>
  )
}
