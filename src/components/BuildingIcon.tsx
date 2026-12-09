import {
  IconBallBasketball,
  IconBed,
  IconBook,
  IconBowlSpoon,
  IconBuilding,
  IconBuildingCommunity,
  IconBuildingHospital,
  IconMicroscope,
  IconPalette,
  IconTheater,
  IconUsers,
} from '@tabler/icons-react'
import type { BuildingIconName } from '../data/buildings'

// Pictures for the icon names stored in `buildings.icon`. A building picks a
// name in the database; nothing here is keyed by building id.
const icons: Record<BuildingIconName, typeof IconBuilding> = {
  building: IconBuilding,
  library: IconBook,
  arts: IconPalette,
  students: IconUsers,
  science: IconMicroscope,
  health: IconBuildingHospital,
  dining: IconBowlSpoon,
  theater: IconTheater,
  residence: IconBed,
  athletics: IconBallBasketball,
  services: IconBuildingCommunity,
}

export function BuildingIcon({ name, className }: { name: BuildingIconName; className?: string }) {
  const Icon = icons[name] ?? IconBuilding
  return <Icon className={className} aria-hidden="true" size={20} stroke={1.75} />
}
