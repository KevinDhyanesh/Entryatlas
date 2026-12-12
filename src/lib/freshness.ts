import type { DemoFeature } from '../data/buildings'

/** After this many months without a fresh check, a detail is marked "Review due". */
export const reviewDueAfterMonths = 12

/** The most recent date someone looked at this detail: checked, else reviewed, else reported. */
export function lastLookedAt(feature: DemoFeature): string | null {
  return feature.checkedAt ?? feature.lastReviewedAt ?? feature.reportedAt ?? null
}

/**
 * True when a Verified or Reported detail was last looked at more than
 * reviewDueAfterMonths ago. An old answer is not proof of today's condition.
 * Unknown details have nothing to go stale, so they are never due.
 */
export function isReviewDue(feature: DemoFeature, now: Date = new Date()): boolean {
  if (feature.status === 'unknown') return false
  const last = lastLookedAt(feature)
  if (!last) return false
  const lastDate = new Date(last)
  if (Number.isNaN(lastDate.getTime())) return false
  const cutoff = new Date(now)
  cutoff.setMonth(cutoff.getMonth() - reviewDueAfterMonths)
  return lastDate < cutoff
}
