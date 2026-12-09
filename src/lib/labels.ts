import type { DemoFeature } from '../data/buildings'
import type { FeatureReport } from '../components/FeatureReportForm'

export const accessValueLabels: Record<NonNullable<DemoFeature['value']>, string> = {
  yes: 'Available',
  no: 'Not available',
  limited: 'Limited or conditional',
  unknown: 'Not recorded',
}

export const reviewStatusLabels: Record<FeatureReport['reviewStatus'], string> = {
  pending: 'Pending',
  reported: 'Reported',
  verified: 'Verified',
  rejected: 'Rejected',
  superseded: 'Closed',
}

export const formatDate = (value: string) =>
  new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value))
