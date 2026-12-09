import type { AccessValue, DemoBuilding, DemoFeature } from '../data/buildings'
import { needFeatureKey, type AccessNeed } from '../data/features'

type AnsweredValue = Exclude<AccessValue, 'unknown'>

const answerWording: Record<AnsweredValue, string> = {
  yes: 'Available',
  no: 'Not available',
  limited: 'Limited or conditional',
}

function hasAnswer(record: DemoFeature): record is DemoFeature & { value: AnsweredValue } {
  return record.status !== 'unknown' && record.value !== undefined && record.value !== 'unknown'
}

/**
 * One-line summary of what is known about a feature across a building's
 * entrances. It states the recorded answer (yes / no / limited) first and the
 * evidence state second, so a verified "no" never reads as a verified "yes".
 */
export function summarizeNeedEvidence(records: DemoFeature[]): string {
  if (records.length === 0) return 'Unknown — no details recorded'

  const answered = records.filter(hasAnswer)
  if (answered.length === 0) {
    return records.some((record) => record.status !== 'unknown')
      ? 'Unknown — answer not recorded yet'
      : 'Unknown — no reliable information'
  }

  const answers = new Set(answered.map((record) => record.value))
  const otherEntrancesNote = answered.length < records.length ? '; other entrances unknown' : ''

  if (answers.size > 1) return `Differs by entrance — compare entrance details${otherEntrancesNote}`

  const [answer] = answers
  const allVerified = answered.every((record) => record.status === 'verified')
  const noneVerified = answered.every((record) => record.status !== 'verified')
  const evidence = allVerified
    ? 'verified'
    : noneVerified
      ? 'reported, not yet checked'
      : 'partly verified'

  return `${answerWording[answer]} — ${evidence}${otherEntrancesNote}`
}

/** Summary for one access need across all of a building's entrances. */
export function buildingNeedEvidence(
  building: DemoBuilding,
  need: AccessNeed,
  displayFeature: (entranceId: string, feature: DemoFeature) => DemoFeature,
): string {
  const featureKey = needFeatureKey(need)
  const records = building.entrances.flatMap((entrance) =>
    entrance.features
      .filter((feature) => feature.key === featureKey)
      .map((feature) => displayFeature(entrance.id, feature)),
  )
  return summarizeNeedEvidence(records)
}
