import {
  IconArrowRampRight,
  IconBraille,
  IconChevronDown,
  IconDoor,
  IconElevator,
  IconHandStop,
  IconStairs,
  IconVolume,
  IconWheelchair,
} from '@tabler/icons-react'
import { accessNeeds, type AccessNeed } from '../data/features'

export type { AccessNeed }

// Only the icons live here; the needs and the feature each one reads are in
// src/data/features.ts.
const needIcons: Record<AccessNeed, typeof IconDoor> = {
  stepFree: IconWheelchair,
  automaticDoor: IconDoor,
  steps: IconStairs,
  ramp: IconArrowRampRight,
  handrail: IconHandStop,
  lift: IconElevator,
  tactileWayfinding: IconBraille,
  audioInformation: IconVolume,
}

export const needOptions = accessNeeds.map((need) => ({ ...need, icon: needIcons[need.id] }))

type NeedsSelectorProps = {
  selectedNeeds: AccessNeed[]
  onChange: (needs: AccessNeed[]) => void
}

export function NeedsSelector({ selectedNeeds, onChange }: NeedsSelectorProps) {
  function handleChange(need: AccessNeed, isChecked: boolean) {
    onChange(isChecked
      ? [...selectedNeeds, need]
      : selectedNeeds.filter((selectedNeed) => selectedNeed !== need))
  }

  const moreOptions = needOptions.slice(4)
  const moreSelected = moreOptions.filter((option) => selectedNeeds.includes(option.id)).length

  function renderOption(option: (typeof needOptions)[number]) {
    const Icon = option.icon
    return (
      <label className="need-option" key={option.id}>
        <input
          type="checkbox"
          checked={selectedNeeds.includes(option.id)}
          onChange={(event) => handleChange(option.id, event.target.checked)}
        />
        <span className="need-check" aria-hidden="true" />
        <Icon aria-hidden="true" size={18} stroke={1.75} />
        <span>{option.label}</span>
      </label>
    )
  }

  return (
    <fieldset className="needs-selector">
      <legend>Compare buildings by what you need</legend>
      <div className="needs-options">
        {needOptions.slice(0, 4).map(renderOption)}
        <details className="more-needs">
          <summary>
            More needs{moreSelected > 0 && <span className="count"> ({moreSelected} on)</span>}
            <IconChevronDown aria-hidden="true" size={16} stroke={1.75} />
          </summary>
          <div className="more-needs-list">
            {moreOptions.map(renderOption)}
          </div>
        </details>
      </div>
    </fieldset>
  )
}
