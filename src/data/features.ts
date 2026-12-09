// The one list of entrance features. Everything in the app matches features by
// `key`, which is `entrance_features.feature_key` in the database and in
// supabase/seed.sql. Labels are for display only, so renaming one never breaks
// a match.

export const entranceFeatures = [
  { key: 'step-free-access', label: 'Step-free access' },
  { key: 'steps-or-raised-threshold', label: 'Steps or raised threshold' },
  { key: 'handrails', label: 'Handrails' },
  { key: 'lift-access', label: 'Lift access' },
  { key: 'accessible-toilet', label: 'Accessible toilet' },
  { key: 'tactile-wayfinding', label: 'Tactile wayfinding' },
  { key: 'audio-information', label: 'Audio information' },
  { key: 'ramp', label: 'Ramp' },
  { key: 'automatic-door', label: 'Automatic door' },
] as const

export type FeatureKey = (typeof entranceFeatures)[number]['key']

export function featureLabel(key: string): string {
  return entranceFeatures.find((feature) => feature.key === key)?.label ?? key
}

// The needs a visitor can compare buildings by. Each one reads a single
// feature, named by its key. `label` is the short name on the checkbox.
export const accessNeeds = [
  { id: 'stepFree', featureKey: 'step-free-access', label: 'Step-free access' },
  { id: 'automaticDoor', featureKey: 'automatic-door', label: 'Automatic door' },
  { id: 'steps', featureKey: 'steps-or-raised-threshold', label: 'Stairs' },
  { id: 'ramp', featureKey: 'ramp', label: 'Ramps' },
  { id: 'handrail', featureKey: 'handrails', label: 'Handrails' },
  { id: 'lift', featureKey: 'lift-access', label: 'Lift access' },
  { id: 'tactileWayfinding', featureKey: 'tactile-wayfinding', label: 'Tactile wayfinding' },
  { id: 'audioInformation', featureKey: 'audio-information', label: 'Audio information' },
] as const satisfies ReadonlyArray<{ id: string; featureKey: FeatureKey; label: string }>

export type AccessNeed = (typeof accessNeeds)[number]['id']

export function needFeatureKey(need: AccessNeed): FeatureKey {
  return accessNeeds.find((option) => option.id === need)!.featureKey
}
