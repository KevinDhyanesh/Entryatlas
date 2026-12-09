import { entranceFeatures, type FeatureKey } from './features'

export type EvidenceState = 'verified' | 'reported' | 'unknown'
export type AccessValue = 'yes' | 'no' | 'limited' | 'unknown'

// The icon names a building can use; `buildings.icon` in the database allows
// the same list. The app maps each name to a picture in src/components/BuildingIcon.tsx.
export const buildingIconNames = [
  'building',
  'library',
  'arts',
  'students',
  'science',
  'health',
  'dining',
  'theater',
  'residence',
  'athletics',
  'services',
] as const

export type BuildingIconName = (typeof buildingIconNames)[number]

export type DemoFeature = {
  key: string
  label: string
  status: EvidenceState
  value?: AccessValue
  observation: string | null
  sourceDescription?: string | null
  sourceUrl?: string | null
  verificationNote?: string | null
  verificationUrl?: string | null
  checkedAt?: string | null
  reportedAt?: string | null
  lastReviewedAt?: string | null
}

export type DemoEntrance = {
  id: string
  label: string
  locationDescription: string
  features: DemoFeature[]
}

export type DemoBuilding = {
  id: string
  name: string
  description: string
  area: string
  // Public path of the illustration, or '' for none.
  imagePath: string
  icon: BuildingIconName
  entrances: DemoEntrance[]
}

// Demo mode only: every feature starts Unknown, except the ones listed.
const demoFeatures = (
  reported: Partial<Record<FeatureKey, string>> = {},
): DemoFeature[] =>
  entranceFeatures.map(({ key, label }) => {
    const observation = reported[key]
    return observation
      ? { key, label, status: 'reported', observation }
      : { key, label, status: 'unknown', observation: null }
  })

// Matches supabase/seed.sql.
const demoBuildingList: Array<Omit<DemoBuilding, 'entrances'>> = [
  { id: 'north-library', name: 'North Library', description: 'Library and study spaces', area: 'North Quad', imagePath: '/images/north-library.jpg', icon: 'library' },
  { id: 'arts-hall', name: 'Arts Hall', description: 'Classrooms, studios, and event spaces', area: 'Garden Walk', imagePath: '/images/arts-hall.jpg', icon: 'arts' },
  { id: 'student-union', name: 'Student Union', description: 'Dining, student services, and gathering spaces', area: 'East Lawn', imagePath: '/images/student-union.jpg', icon: 'students' },
  { id: 'science-center', name: 'Science Center', description: 'Teaching labs and classrooms', area: 'West Quad', imagePath: '/images/science-center.jpg', icon: 'science' },
  { id: 'health-center', name: 'Campus Health Center', description: 'Student health and wellness services', area: 'South Walk', imagePath: '/images/health-center.jpg', icon: 'health' },
  { id: 'cedar-commons', name: 'Cedar Commons', description: 'Dining and shared campus spaces', area: 'Central Green', imagePath: '/images/cedar-commons.jpg', icon: 'dining' },
  { id: 'west-auditorium', name: 'West Auditorium', description: 'Lectures, performances, and campus events', area: 'Ridge Court', imagePath: '/images/west-auditorium.jpg', icon: 'theater' },
  { id: 'east-residence', name: 'East Residence Hall', description: 'Student housing and shared facilities', area: 'Harbor Walk', imagePath: '/images/east-residence.jpg', icon: 'residence' },
  { id: 'athletics-pavilion', name: 'Athletics Pavilion', description: 'Sports, fitness, and recreation', area: 'North Field', imagePath: '/images/athletics-pavilion.jpg', icon: 'athletics' },
  { id: 'student-services', name: 'Student Services Center', description: 'Admissions and student support', area: 'Garden Walk', imagePath: '/images/student-services.jpg', icon: 'services' },
]

const demoReported: Partial<Record<string, Partial<Record<FeatureKey, string>>>> = {
  'north-library': {
    ramp: 'Fictional demo; not surveyed.',
    'automatic-door': 'Fictional demo; not surveyed.',
  },
}

export const demoBuildings: DemoBuilding[] = demoBuildingList.map((building) => ({
  ...building,
  area: `${building.area} · fictional campus`,
  entrances: [
    {
      id: `${building.id}-main`,
      label: 'Main entrance',
      locationDescription: 'Fictional demo entrance; details have not been surveyed.',
      features: demoFeatures(demoReported[building.id]),
    },
  ],
}))
