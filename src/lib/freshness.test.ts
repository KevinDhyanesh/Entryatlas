import { describe, expect, it } from 'vitest'
import type { DemoFeature } from '../data/buildings'
import { isReviewDue, lastLookedAt } from './freshness'

const now = new Date('2026-12-12T12:00:00Z')
const feature = (overrides: Partial<DemoFeature> = {}): DemoFeature => ({
  key: 'step_free_route',
  label: 'Step-free route',
  status: 'verified',
  value: 'yes',
  observation: 'Level path from the drop-off point.',
  ...overrides,
})

describe('lastLookedAt', () => {
  it('prefers the check date, then the review date, then the report date', () => {
    expect(lastLookedAt(feature({ checkedAt: '2026-01-01', lastReviewedAt: '2026-02-01', reportedAt: '2026-03-01' }))).toBe('2026-01-01')
    expect(lastLookedAt(feature({ lastReviewedAt: '2026-02-01', reportedAt: '2026-03-01' }))).toBe('2026-02-01')
    expect(lastLookedAt(feature({ reportedAt: '2026-03-01' }))).toBe('2026-03-01')
    expect(lastLookedAt(feature())).toBeNull()
  })
})

describe('isReviewDue', () => {
  it('is due when the last check is more than 12 months old', () => {
    expect(isReviewDue(feature({ checkedAt: '2025-12-01T00:00:00Z' }), now)).toBe(true)
  })

  it('is not due within 12 months', () => {
    expect(isReviewDue(feature({ checkedAt: '2025-12-20T00:00:00Z' }), now)).toBe(false)
  })

  it('applies to Reported details by their report or review date', () => {
    expect(isReviewDue(feature({ status: 'reported', reportedAt: '2024-06-01T00:00:00Z' }), now)).toBe(true)
    expect(isReviewDue(feature({ status: 'reported', reportedAt: '2024-06-01T00:00:00Z', lastReviewedAt: '2026-06-01T00:00:00Z' }), now)).toBe(false)
  })

  it('is never due for Unknown details, or with no date or a bad date', () => {
    expect(isReviewDue(feature({ status: 'unknown', reportedAt: '2020-01-01T00:00:00Z' }), now)).toBe(false)
    expect(isReviewDue(feature(), now)).toBe(false)
    expect(isReviewDue(feature({ checkedAt: 'not a date' }), now)).toBe(false)
  })
})
