import {
  IconArrowRampRight,
  IconBraille,
  IconDoor,
  IconElevator,
  IconHandStop,
  IconStairs,
  IconVolume,
  IconWheelchair,
} from '@tabler/icons-react'

export const needOptions = [
  { id: 'stepFree', label: 'Step-free access', description: 'Steps, ramps, and level entrances.', icon: IconWheelchair },
  { id: 'automaticDoor', label: 'Automatic door', description: 'Doors that open automatically.', icon: IconDoor },
  { id: 'steps', label: 'Stairs', description: 'Steps or raised thresholds at an entrance.', icon: IconStairs },
  { id: 'ramp', label: 'Ramps', description: 'Ramps at or near an entrance.', icon: IconArrowRampRight },
  { id: 'handrail', label: 'Handrails', description: 'Handrails near steps or on ramps.', icon: IconHandStop },
  { id: 'lift', label: 'Lift access', description: 'Lifts and the floors they serve.', icon: IconElevator },
  { id: 'tactileWayfinding', label: 'Tactile wayfinding', description: 'Tactile signs or guiding surfaces.', icon: IconBraille },
  { id: 'audioInformation', label: 'Audio information', description: 'Audio announcements or guides.', icon: IconVolume },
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

  return (
    <fieldset className="needs-selector">
      <legend>What would you like information about?</legend>
      <div className="needs-options">
        {needOptions.slice(0, 4).map((option) => {
          const Icon = option.icon
          return (
            <label className="need-option" key={option.id} title={option.description}>
              <input
                type="checkbox"
                checked={selectedNeeds.includes(option.id)}
                onChange={(event) => handleChange(option.id, event.target.checked)}
              />
              <Icon aria-hidden="true" size={21} stroke={1.7} />
              <span>{option.label}</span>
            </label>
          )
        })}
        <details className="more-needs">
          <summary><span aria-hidden="true">···</span> More</summary>
          <div className="more-needs-list">
            {needOptions.slice(4).map((option) => {
              const Icon = option.icon
              return (
                <label className="need-option" key={option.id} title={option.description}>
                  <input
                    type="checkbox"
                    checked={selectedNeeds.includes(option.id)}
                    onChange={(event) => handleChange(option.id, event.target.checked)}
                  />
                  <Icon aria-hidden="true" size={21} stroke={1.7} />
                  <span>{option.label}</span>
                </label>
              )
            })}
          </div>
        </details>
      </div>
    </fieldset>
  )
}
