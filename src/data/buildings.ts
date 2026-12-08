export type EvidenceState = 'verified' | 'reported' | 'unknown'
export type AccessValue = 'yes' | 'no' | 'limited' | 'unknown'

export type DemoFeature = {
  key?: string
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
  entrances: DemoEntrance[]
}

const unknownFeatures = (): DemoFeature[] => [
  'Step-free access',
  'Steps or raised threshold',
  'Handrails',
  'Lift access',
  'Accessible toilet',
  'Tactile wayfinding',
  'Audio information',
  'Ramp',
  'Automatic door',
].map((label) => ({ label, status: 'unknown', observation: null }))

const additionalBuildings = [
  { id: 'science-center', name: 'Science Center', description: 'Teaching labs and classrooms', area: 'West Quad' },
  { id: 'health-center', name: 'Campus Health Center', description: 'Student health and wellness services', area: 'South Walk' },
  { id: 'cedar-commons', name: 'Cedar Commons', description: 'Dining and shared campus spaces', area: 'Central Green' },
  { id: 'west-auditorium', name: 'West Auditorium', description: 'Lectures, performances, and campus events', area: 'Ridge Court' },
  { id: 'east-residence', name: 'East Residence Hall', description: 'Student housing and shared facilities', area: 'Harbor Walk' },
  { id: 'athletics-pavilion', name: 'Athletics Pavilion', description: 'Sports, fitness, and recreation', area: 'North Field' },
  { id: 'student-services', name: 'Student Services Center', description: 'Admissions and student support', area: 'Garden Walk' },
] as const

export const demoBuildings: DemoBuilding[] = [
  {
    id: 'north-library',
    name: 'North Library',
    description: 'Library and study spaces',
    area: 'North Quad · fictional campus',
    entrances: [
      {
        id: 'north-library-main',
        label: 'Main entrance',
        locationDescription: 'Fictional demo entrance; details have not been surveyed.',
        features: [
          { label: 'Step-free access', status: 'unknown', observation: null },
          { label: 'Steps or raised threshold', status: 'unknown', observation: null },
          { label: 'Handrails', status: 'unknown', observation: null },
          { label: 'Lift access', status: 'unknown', observation: null },
          { label: 'Accessible toilet', status: 'unknown', observation: null },
          { label: 'Tactile wayfinding', status: 'unknown', observation: null },
          { label: 'Audio information', status: 'unknown', observation: null },
          {
            label: 'Ramp',
            status: 'reported',
            observation: 'Fictional demo; not surveyed.',
          },
          {
            label: 'Automatic door',
            status: 'reported',
            observation: 'Fictional demo; not surveyed.',
          },
        ],
      },
    ],
  },
  {
    id: 'arts-hall',
    name: 'Arts Hall',
    description: 'Classrooms, studios, and event spaces',
    area: 'Garden Walk · fictional campus',
    entrances: [
      {
        id: 'arts-hall-main',
        label: 'Main entrance',
        locationDescription: 'Fictional demo entrance; details have not been surveyed.',
        features: [
          { label: 'Step-free access', status: 'unknown', observation: null },
          { label: 'Steps or raised threshold', status: 'unknown', observation: null },
          { label: 'Handrails', status: 'unknown', observation: null },
          { label: 'Lift access', status: 'unknown', observation: null },
          { label: 'Accessible toilet', status: 'unknown', observation: null },
          { label: 'Tactile wayfinding', status: 'unknown', observation: null },
          { label: 'Audio information', status: 'unknown', observation: null },
          { label: 'Ramp', status: 'unknown', observation: null },
          { label: 'Automatic door', status: 'unknown', observation: null },
        ],
      },
    ],
  },
  {
    id: 'science-annex',
    name: 'Student Union',
    description: 'Dining, student services, and gathering spaces',
    area: 'East Lawn · fictional campus',
    entrances: [
      {
        id: 'student-union-main',
        label: 'Main entrance',
        locationDescription: 'Fictional demo entrance; details have not been surveyed.',
        features: [
          { label: 'Step-free access', status: 'unknown', observation: null },
          { label: 'Steps or raised threshold', status: 'unknown', observation: null },
          { label: 'Handrails', status: 'unknown', observation: null },
          { label: 'Lift access', status: 'unknown', observation: null },
          { label: 'Accessible toilet', status: 'unknown', observation: null },
          { label: 'Tactile wayfinding', status: 'unknown', observation: null },
          { label: 'Audio information', status: 'unknown', observation: null },
          { label: 'Ramp', status: 'unknown', observation: null },
          { label: 'Automatic door', status: 'unknown', observation: null },
        ],
      },
    ],
  },
  ...additionalBuildings.map((building): DemoBuilding => ({
    ...building,
    area: `${building.area} · fictional campus`,
    entrances: [
      {
        id: `${building.id}-main`,
        label: 'Main entrance',
        locationDescription: 'Fictional demo entrance; approach and access details have not been surveyed.',
        features: unknownFeatures(),
      },
    ],
  })),
]
