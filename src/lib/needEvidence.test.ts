import { describe, expect, it } from 'vitest'
import type { DemoFeature } from '../data/buildings'
import { summarizeNeedEvidence } from './needEvidence'

const feature = (status: DemoFeature['status'], value?: DemoFeature['value']): DemoFeature => ({
  key: 'ramp',
  label: 'Ramp',
  status,
  value,
  observation: null,
})

describe('summarizeNeedEvidence', () => {
  it('says nothing is recorded when there are no entrances', () => {
    expect(summarizeNeedEvidence([])).toBe('Unknown — no details recorded')
  })

  it('treats unknown entrances as having no reliable information', () => {
    expect(summarizeNeedEvidence([feature('unknown'), feature('unknown', 'unknown')])).toBe(
      'Unknown — no reliable information',
    )
  })

  it('does not count a reported or verified row with no answer as an answer', () => {
    expect(summarizeNeedEvidence([feature('reported'), feature('verified', 'unknown')])).toBe(
      'Unknown — answer not recorded yet',
    )
  })

  it('states a verified "no" as not available, never as available', () => {
    expect(summarizeNeedEvidence([feature('verified', 'no')])).toBe('Not available — verified')
  })

  it('states the answer first and the evidence second', () => {
    expect(summarizeNeedEvidence([feature('verified', 'yes')])).toBe('Available — verified')
    expect(summarizeNeedEvidence([feature('reported', 'limited')])).toBe(
      'Limited or conditional — reported, not yet checked',
    )
  })

  it('says "partly verified" when only some entrances were checked', () => {
    expect(summarizeNeedEvidence([feature('verified', 'yes'), feature('reported', 'yes')])).toBe(
      'Available — partly verified',
    )
  })

  it('flags entrances that disagree instead of picking one', () => {
    expect(summarizeNeedEvidence([feature('verified', 'yes'), feature('verified', 'no')])).toBe(
      'Differs by entrance — compare entrance details',
    )
  })

  it('notes when other entrances are still unknown', () => {
    expect(summarizeNeedEvidence([feature('verified', 'yes'), feature('unknown')])).toBe(
      'Available — verified; other entrances unknown',
    )
    expect(
      summarizeNeedEvidence([feature('verified', 'yes'), feature('reported', 'no'), feature('unknown')]),
    ).toBe('Differs by entrance — compare entrance details; other entrances unknown')
  })
})
