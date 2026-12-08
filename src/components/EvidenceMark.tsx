import { IconCircleCheck, IconCircleCheckFilled, IconHelpCircle } from '@tabler/icons-react'
import type { EvidenceState } from '../data/buildings'

const evidenceLabels: Record<EvidenceState, string> = {
  verified: 'Verified',
  reported: 'Reported',
  unknown: 'Unknown',
}

const evidenceIcons = {
  verified: IconCircleCheckFilled,
  reported: IconCircleCheck,
  unknown: IconHelpCircle,
}

/**
 * How sure EntryAtlas is about a detail. Each state has its own shape as well
 * as its own color, so the difference never depends on color alone.
 */
export function EvidenceMark({ status }: { status: EvidenceState }) {
  const Icon = evidenceIcons[status]
  return (
    <span className={`evidence evidence--${status}`}>
      <Icon aria-hidden="true" size={18} stroke={1.75} />
      {evidenceLabels[status]}
    </span>
  )
}
