import { describe, expect, it } from 'vitest'
import type { FeatureReport } from '../components/FeatureReportForm'
import type { DemoFeature } from '../data/buildings'
import {
  applyDemoReview,
  createDemoReport,
  demoInboxPage,
  demoMyReportsPage,
  featureWithDemoReport,
  normalizeFeatureReport,
  parseFeatureReports,
  type DemoReview,
} from './demoReports'

const now = '2026-12-09T10:00:00.000Z'

const report = (overrides: Partial<FeatureReport> = {}): FeatureReport => ({
  id: 'r1',
  buildingId: 'north-library',
  entranceId: 'north-library-main',
  featureKey: 'ramp',
  featureLabel: 'Ramp',
  suggestedValue: 'yes',
  message: 'There is a ramp by the main door.',
  sourceDescription: null,
  sourceUrl: null,
  reviewStatus: 'pending',
  submittedAt: '2026-12-01T09:00:00.000Z',
  reviewedAt: null,
  ...overrides,
})

const unknownRamp: DemoFeature = { key: 'ramp', label: 'Ramp', status: 'unknown', observation: null }

describe('normalizeFeatureReport', () => {
  it('drops values that are not reports', () => {
    expect(normalizeFeatureReport(null)).toBeNull()
    expect(normalizeFeatureReport({ id: 'x' })).toBeNull()
    expect(normalizeFeatureReport({ ...report(), reviewStatus: 'bogus' })).toBeNull()
  })

  it('upgrades old saved reports: accepted becomes reported and the key comes from the label', () => {
    const { featureKey: _unused, ...old } = report({ featureLabel: 'Step-free route' })
    const normalized = normalizeFeatureReport({ ...old, reviewStatus: 'accepted', suggestedValue: 'maybe' })
    expect(normalized).toMatchObject({ featureKey: 'step-free-route', reviewStatus: 'reported', suggestedValue: 'yes' })
  })
})

describe('parseFeatureReports', () => {
  it('returns no reports for missing, broken or non-list data', () => {
    expect(parseFeatureReports(null)).toEqual([])
    expect(parseFeatureReports('{not json')).toEqual([])
    expect(parseFeatureReports('{"id":"r1"}')).toEqual([])
  })

  it('keeps the valid reports in a saved list', () => {
    expect(parseFeatureReports(JSON.stringify([report(), { id: 'broken' }]))).toHaveLength(1)
  })
})

describe('createDemoReport', () => {
  it('starts as a pending report for the given entrance', () => {
    const created = createDemoReport('arts-hall', 'arts-hall-side', {
      featureKey: 'ramp',
      featureLabel: 'Ramp',
      suggestedValue: 'no',
      message: 'No ramp.',
      sourceDescription: null,
      sourceUrl: null,
    }, now)
    expect(created).toMatchObject({ buildingId: 'arts-hall', entranceId: 'arts-hall-side', reviewStatus: 'pending', submittedAt: now, reviewedAt: null })
    expect(created.id).not.toBe('')
  })
})

const review = (overrides: Partial<DemoReview> = {}): DemoReview => ({ note: null, url: null, reason: null, ...overrides })

describe('applyDemoReview', () => {
  const sameFeature = report({ id: 'r2' })
  const otherFeature = report({ id: 'r3', featureKey: 'door' })

  it('saves the decision with the reviewer note and closes other pending reports on the feature', () => {
    const result = applyDemoReview(
      [report(), sameFeature, otherFeature], 'r1', 'verified',
      review({ note: 'Measured it.', previous: { value: 'unknown', status: 'unknown' } }), now,
    )
    expect(result[0]).toMatchObject({
      reviewStatus: 'verified', reviewedAt: now, verificationNote: 'Measured it.',
      previousValue: 'unknown', previousStatus: 'unknown', rejectionReason: null,
    })
    expect(result[1]).toMatchObject({ reviewStatus: 'superseded', supersededBy: 'r1' })
    expect(result[2].reviewStatus).toBe('pending')
  })

  it('saves the reason and leaves the other reports open when the report is rejected', () => {
    const result = applyDemoReview(
      [report(), sameFeature], 'r1', 'rejected',
      review({ reason: 'The ramp was removed.', previous: { value: 'yes', status: 'reported' } }), now,
    )
    expect(result.map((item) => item.reviewStatus)).toEqual(['rejected', 'pending'])
    expect(result[0]).toMatchObject({ rejectionReason: 'The ramp was removed.', previousValue: null })
  })

  it('does nothing to a report that was already reviewed', () => {
    const reports = [report({ reviewStatus: 'rejected' })]
    expect(applyDemoReview(reports, 'r1', 'reported', review(), now)).toBe(reports)
  })
})

describe('featureWithDemoReport', () => {
  it('fills an Unknown feature from an accepted report', () => {
    const shown = featureWithDemoReport([report({ reviewStatus: 'reported', reviewedAt: now })], 'north-library', 'north-library-main', unknownRamp)
    expect(shown).toMatchObject({ status: 'reported', value: 'yes', reportedAt: now, checkedAt: null, verificationNote: null })
  })

  it('shows the reviewer check only for a Verified report', () => {
    const shown = featureWithDemoReport(
      [report({ reviewStatus: 'verified', reviewedAt: now, verificationNote: 'Measured it.' })],
      'north-library',
      'north-library-main',
      unknownRamp,
    )
    expect(shown).toMatchObject({ status: 'verified', checkedAt: now, verificationNote: 'Measured it.' })
  })

  it('ignores pending reports and never replaces recorded information', () => {
    expect(featureWithDemoReport([report()], 'north-library', 'north-library-main', unknownRamp)).toBe(unknownRamp)
    const recorded: DemoFeature = { ...unknownRamp, status: 'verified', value: 'no' }
    expect(featureWithDemoReport([report({ reviewStatus: 'reported' })], 'north-library', 'north-library-main', recorded)).toBe(recorded)
  })
})

const at = (day: number) => `2026-12-${String(day).padStart(2, '0')}T09:00:00.000Z`

describe('demoInboxPage', () => {
  const reports = [
    report({ id: 'new', submittedAt: at(5) }),
    report({ id: 'old', submittedAt: at(1) }),
    report({ id: 'done-early', reviewStatus: 'rejected', submittedAt: at(1), reviewedAt: at(2) }),
    report({ id: 'done-late', reviewStatus: 'reported', submittedAt: at(1), reviewedAt: at(6) }),
  ]

  it('lists pending reports oldest first and counts them', () => {
    const page = demoInboxPage(reports, 'pending', 0)
    expect(page.reports.map((item) => item.id)).toEqual(['old', 'new'])
    expect(page).toMatchObject({ total: 2, pendingTotal: 2 })
  })

  it('lists reviewed reports most recently reviewed first, still counting pending ones', () => {
    const page = demoInboxPage(reports, 'reviewed', 0)
    expect(page.reports.map((item) => item.id)).toEqual(['done-late', 'done-early'])
    expect(page).toMatchObject({ total: 2, pendingTotal: 2 })
  })

  it('splits long lists into pages of 20', () => {
    const many = Array.from({ length: 45 }, (_, index) => report({ id: `p${index}`, submittedAt: new Date(Date.UTC(2026, 0, 1, 0, index)).toISOString() }))
    expect(demoInboxPage(many, 'pending', 0).reports).toHaveLength(20)
    expect(demoInboxPage(many, 'pending', 2).reports.map((item) => item.id)).toEqual(['p40', 'p41', 'p42', 'p43', 'p44'])
    expect(demoInboxPage(many, 'pending', 2).total).toBe(45)
  })
})

describe('demoMyReportsPage', () => {
  it('lists every report from this browser, newest first', () => {
    const page = demoMyReportsPage([
      report({ id: 'a', submittedAt: '2026-12-01T09:00:00.000Z' }),
      report({ id: 'b', submittedAt: '2026-12-03T09:00:00.000Z', reviewStatus: 'rejected' }),
    ], 0)
    expect(page.reports.map((item) => item.id)).toEqual(['b', 'a'])
    expect(page.total).toBe(2)
  })
})
