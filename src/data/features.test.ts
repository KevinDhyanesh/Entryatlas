import { describe, expect, it } from 'vitest'
import { accessNeeds, entranceFeatures, featureLabel } from './features'
import { demoBuildings } from './buildings'
import seed from '../../supabase/seed.sql?raw'

describe('entrance features', () => {
  it('has one entry per key', () => {
    const keys = entranceFeatures.map((feature) => feature.key)
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('matches the keys and labels in supabase/seed.sql', () => {
    for (const { key, label } of entranceFeatures) {
      expect(seed).toContain(`('${key}', '${label}',`)
    }
  })

  it('gives every need a feature that exists', () => {
    for (const need of accessNeeds) {
      expect(entranceFeatures.some((feature) => feature.key === need.featureKey)).toBe(true)
    }
  })

  it('falls back to the key for an unknown feature label', () => {
    expect(featureLabel('ramp')).toBe('Ramp')
    expect(featureLabel('new-feature')).toBe('new-feature')
  })

  it('builds the demo directory from the same keys', () => {
    for (const building of demoBuildings) {
      for (const entrance of building.entrances) {
        expect(entrance.features.map((feature) => feature.key)).toEqual(entranceFeatures.map((feature) => feature.key))
      }
    }
    expect(demoBuildings.map((building) => building.id)).not.toContain('science-annex')
  })
})
