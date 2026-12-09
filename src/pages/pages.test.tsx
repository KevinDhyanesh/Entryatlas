import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { FeatureReport } from '../components/FeatureReportForm'
import { demoBuildings } from '../data/buildings'
import { filterBuildings } from '../hooks/useDirectory'
import { DirectoryPage } from './DirectoryPage'
import { ReviewerPage } from './ReviewerPage'

const noop = () => {}
const asyncNoop = async () => {}

const renderDirectory = (overrides: Partial<Parameters<typeof DirectoryPage>[0]> = {}) => {
  const { filteredBuildings, selectedBuilding } = filterBuildings(demoBuildings, '', demoBuildings[0].id)
  return renderToStaticMarkup(
    <DirectoryPage
      demoMode
      buildings={demoBuildings}
      loading={false}
      loadError=""
      onRetry={noop}
      searchText=""
      onSearchChange={noop}
      selectedNeeds={[]}
      onNeedsChange={noop}
      filteredBuildings={filteredBuildings}
      selectedBuilding={selectedBuilding}
      onSelectBuilding={noop}
      profileTitleRef={null}
      canSuggest
      authReady
      displayFeature={(_buildingId, _entranceId, feature) => feature}
      onNavigate={noop}
      onSubmitReport={asyncNoop}
      {...overrides}
    />,
  )
}

describe('filterBuildings', () => {
  it('matches part of the name, ignoring case and spaces around it', () => {
    const { filteredBuildings } = filterBuildings(demoBuildings, '  LIBRARY ', null)
    expect(filteredBuildings.map((building) => building.id)).toEqual(['north-library'])
  })

  it('falls back to the first match when the selected building is filtered out', () => {
    const { selectedBuilding } = filterBuildings(demoBuildings, 'arts', 'north-library')
    expect(selectedBuilding?.id).toBe('arts-hall')
  })

  it('selects nothing when no building matches', () => {
    expect(filterBuildings(demoBuildings, 'zzz', 'north-library').selectedBuilding).toBeNull()
  })
})

describe('DirectoryPage', () => {
  it('lists every building and shows the selected one in the profile', () => {
    const html = renderDirectory()
    for (const building of demoBuildings) expect(html).toContain(building.name)
    expect(html).toContain(`<h2 id="profile-title" tabindex="-1">${demoBuildings[0].name}</h2>`)
    expect(html).toContain('Demo mode.')
  })

  it('asks signed-out visitors to sign in before suggesting a correction', () => {
    const html = renderDirectory({ demoMode: false, canSuggest: false })
    expect(html).toContain('You need an account to suggest a correction')
    expect(html).not.toContain('Demo mode.')
  })

  it('offers a retry when the shared directory fails to load', () => {
    const html = renderDirectory({ demoMode: false, loadError: 'Something went wrong on our side.' })
    expect(html).toContain('role="alert"')
    expect(html).toContain('Try again')
  })
})

const pendingReport: FeatureReport = {
  id: 'r1',
  buildingId: demoBuildings[0].id,
  entranceId: demoBuildings[0].entrances[0].id,
  featureKey: demoBuildings[0].entrances[0].features[0].key,
  featureLabel: demoBuildings[0].entrances[0].features[0].label,
  suggestedValue: 'yes',
  message: 'Seen on a visit.',
  sourceDescription: null,
  sourceUrl: null,
  reviewStatus: 'pending',
  submittedAt: '2026-12-01T09:00:00.000Z',
  reviewedAt: null,
}

const renderReviewer = (overrides: Partial<Parameters<typeof ReviewerPage>[0]> = {}) =>
  renderToStaticMarkup(
    <ReviewerPage
      canReview
      demoMode
      email={undefined}
      reports={[pendingReport]}
      buildings={demoBuildings}
      reviewingReportId={null}
      message={null}
      onReview={asyncNoop}
      onNavigate={noop}
      {...overrides}
    />,
  )

describe('ReviewerPage', () => {
  it('tells a signed-in account without the reviewer role that it is not a reviewer', () => {
    const html = renderReviewer({ canReview: false })
    expect(html).toContain('This account is not a reviewer')
    expect(html).not.toContain('Accept as Reported')
  })

  it('counts pending reports and labels each review button with its report', () => {
    const html = renderReviewer()
    expect(html).toContain('1 report is waiting for review.')
    expect(html).toContain('aria-describedby="report-title-r1 report-place-r1"')
  })

  it('shows an empty inbox message when there are no reports', () => {
    expect(renderReviewer({ reports: [] })).toContain('No reports to review')
  })
})
