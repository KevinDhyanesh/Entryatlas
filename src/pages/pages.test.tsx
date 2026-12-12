import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { FeatureReport } from '../components/FeatureReportForm'
import { demoBuildings, type DemoFeature } from '../data/buildings'
import { filterBuildings } from '../hooks/useDirectory'
import { buildingIdFromRoute, buildingRoute, isDirectoryRoute } from '../hooks/useRoute'
import { DirectoryPage } from './DirectoryPage'
import { MyReportsPage, reportOutcome } from './MyReportsPage'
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

  it('also matches what a building is used for and its area', () => {
    expect(filterBuildings(demoBuildings, 'dining', null).filteredBuildings.map((building) => building.id))
      .toEqual(['student-union', 'cedar-commons'])
    expect(filterBuildings(demoBuildings, 'north quad', null).filteredBuildings.map((building) => building.id))
      .toEqual(['north-library'])
  })

  it('keeps the selected building on screen while the search filters it out of the list', () => {
    const { filteredBuildings, selectedBuilding } = filterBuildings(demoBuildings, 'arts', 'north-library')
    expect(filteredBuildings.map((building) => building.id)).toEqual(['arts-hall'])
    expect(selectedBuilding?.id).toBe('north-library')
    expect(filterBuildings(demoBuildings, 'zzz', 'north-library').selectedBuilding?.id).toBe('north-library')
  })

  it('shows the first building when none is selected, whatever the search', () => {
    expect(filterBuildings(demoBuildings, 'arts', null).selectedBuilding?.id).toBe(demoBuildings[0].id)
  })

  it('reports a selected id that no building has', () => {
    const result = filterBuildings(demoBuildings, '', 'no-such-building')
    expect(result.selectedBuilding).toBeNull()
    expect(result.buildingNotFound).toBe(true)
    // Still loading: nothing to compare against yet.
    expect(filterBuildings([], '', 'north-library').buildingNotFound).toBe(false)
  })
})

describe('building routes', () => {
  it('round-trips a building id through the URL', () => {
    expect(buildingRoute('north-library')).toBe('building/north-library')
    expect(buildingIdFromRoute(buildingRoute('a b/c'))).toBe('a b/c')
  })

  it('finds no building in other routes or broken ones', () => {
    expect(buildingIdFromRoute('directory')).toBeNull()
    expect(buildingIdFromRoute('building/')).toBeNull()
    expect(buildingIdFromRoute('building/%E0%A4%A')).toBeNull()
  })

  it('treats building routes as the directory page', () => {
    expect(isDirectoryRoute('directory')).toBe(true)
    expect(isDirectoryRoute('building/north-library')).toBe(true)
    expect(isDirectoryRoute('reviewer')).toBe(false)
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

  it('says so when the link names a building that does not exist', () => {
    const html = renderDirectory({ selectedBuilding: null, buildingNotFound: true })
    expect(html).toContain('Building not found')
  })

  it('marks an old Verified detail as review due', () => {
    const old = '2020-01-01T00:00:00Z'
    const html = renderDirectory({
      displayFeature: (_buildingId, _entranceId, feature) =>
        ({ ...feature, status: 'verified', value: 'yes', checkedAt: old }),
    })
    expect(html).toContain('Review due')
    expect(renderDirectory()).not.toContain('Review due')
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

const identity = (_buildingId: string, _entranceId: string, feature: DemoFeature) => feature

const renderReviewer = (overrides: Partial<Parameters<typeof ReviewerPage>[0]> = {}) =>
  renderToStaticMarkup(
    <ReviewerPage
      canReview
      demoMode
      email={undefined}
      tab="pending"
      page={0}
      view={{ reports: [pendingReport], total: 1, pendingTotal: 1 }}
      loading={false}
      buildings={demoBuildings}
      displayFeature={identity}
      reviewingReportId={null}
      message={null}
      onTabChange={noop}
      onPageChange={noop}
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
    expect(renderReviewer({ view: { reports: [], total: 0, pendingTotal: 0 } })).toContain('No reports to review')
    expect(renderReviewer({ tab: 'reviewed', view: { reports: [], total: 0, pendingTotal: 3 } })).toContain('No reviewed reports yet')
  })

  it('shows the value in the directory now next to the suggested value', () => {
    const current = demoBuildings[0].entrances[0].features[0]
    const html = renderReviewer({
      displayFeature: (_b, _e, feature) => ({ ...feature, value: 'no', status: 'reported' }),
    })
    expect(current.key).toBe(pendingReport.featureKey)
    expect(html).toContain('In the directory now')
    expect(html).toMatch(/In the directory now<\/dt><dd><span class="review-value"><span class="review-value-text">Not available<\/span>/)
    expect(html).toMatch(/Suggested value<\/dt><dd><span class="review-value-text">Available<\/span>/)
  })

  it('says so when the suggested value is already in the directory', () => {
    const html = renderReviewer({ displayFeature: (_b, _e, feature) => ({ ...feature, value: 'yes', status: 'reported' }) })
    expect(html).toContain('The directory already shows this value.')
  })

  it('marks the open tab and keeps Reject off until there is a reason', () => {
    const html = renderReviewer()
    expect(html).toMatch(/aria-pressed="true">Pending/)
    expect(html).toMatch(/aria-pressed="false">Reviewed/)
    expect(html).toMatch(/disabled="">Reject report/)
    expect(html).toContain('Reason for rejecting')
  })

  it('shows the value before the review and the rejection reason on reviewed reports', () => {
    const html = renderReviewer({
      tab: 'reviewed',
      view: {
        reports: [
          { ...pendingReport, id: 'r2', reviewStatus: 'reported', reviewedAt: '2026-12-02T09:00:00.000Z', previousValue: 'unknown', previousStatus: 'unknown' },
          { ...pendingReport, id: 'r3', reviewStatus: 'rejected', reviewedAt: '2026-12-02T09:00:00.000Z', rejectionReason: 'Duplicate report' },
        ],
        total: 2,
        pendingTotal: 0,
      },
    })
    expect(html).toContain('Before this review')
    expect(html).toContain('Duplicate report')
    expect(html).not.toContain('Accept as Reported')
  })

  it('adds page buttons only when the list is longer than one page', () => {
    expect(renderReviewer()).not.toContain('Next page')
    const html = renderReviewer({ page: 1, view: { reports: [pendingReport], total: 45, pendingTotal: 45 } })
    expect(html).toContain('Showing 21 to 40 of 45')
    expect(html).toContain('aria-label="Pending report pages"')
  })
})

const renderMyReports = (overrides: Partial<Parameters<typeof MyReportsPage>[0]> = {}) =>
  renderToStaticMarkup(
    <MyReportsPage
      demoMode={false}
      page={0}
      view={{ reports: [{ ...pendingReport, reviewStatus: 'rejected', reviewedAt: '2026-12-02T09:00:00.000Z', rejectionReason: 'The ramp was removed in November.' }], total: 1 }}
      loading={false}
      error=""
      buildings={demoBuildings}
      onPageChange={noop}
      onRetry={noop}
      onNavigate={noop}
      {...overrides}
    />,
  )

describe('MyReportsPage', () => {
  it("shows each report's outcome and the reviewer's reason for a rejection", () => {
    const html = renderMyReports()
    expect(html).toContain('Not accepted.')
    expect(html).toContain('The ramp was removed in November.')
    expect(html).toContain(demoBuildings[0].name)
  })

  it('explains how to send a report when there are none', () => {
    expect(renderMyReports({ view: { reports: [], total: 0 } })).toContain('You have not sent any reports yet')
  })

  it('offers a retry when the reports fail to load', () => {
    const html = renderMyReports({ error: 'Something went wrong on our side.', view: { reports: [], total: 0 } })
    expect(html).toContain('role="alert"')
    expect(html).toContain('Try again')
    expect(html).not.toContain('You have not sent any reports yet')
  })

  it('describes every outcome in plain words', () => {
    expect(reportOutcome({ ...pendingReport })).toBe('Waiting for a reviewer.')
    expect(reportOutcome({ ...pendingReport, reviewStatus: 'superseded' })).toContain('another report')
  })
})
