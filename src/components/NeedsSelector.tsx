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

export const needOptions = [
  { id: 'stepFree', label: 'Step-free access', icon: IconWheelchair },
  { id: 'automaticDoor', label: 'Automatic door', icon: IconDoor },
  { id: 'steps', label: 'Stairs', icon: IconStairs },
  { id: 'ramp', label: 'Ramps', icon: IconArrowRampRight },
  { id: 'handrail', label: 'Handrails', icon: IconHandStop },
  { id: 'lift', label: 'Lift access', icon: IconElevator },
  { id: 'tactileWayfinding', label: 'Tactile wayfinding', icon: IconBraille },
  { id: 'audioInformation', label: 'Audio information', icon: IconVolume },
] as const

export type AccessNeed = (typeof needOptions)[number]['id']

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
