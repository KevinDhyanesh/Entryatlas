import type { User } from '@supabase/supabase-js'
import { buildingIconNames, type BuildingIconName, type DemoBuilding, type DemoFeature } from '../data/buildings'
import type { Tables } from './database.types'
import type { FeatureReport } from '../components/FeatureReportForm'
import { supabase } from './supabaseClient'

// Row types come from the generated src/lib/database.types.ts, so a schema
// change shows up as a type error here instead of hiding behind a cast.
type BuildingRow = Pick<Tables<'buildings'>, 'id' | 'name' | 'description' | 'area' | 'image_path' | 'icon'>
type EntranceRow = Pick<Tables<'entrances'>, 'id' | 'building_id' | 'label' | 'location_description'>
type EntranceFeatureRow = Pick<
  Tables<'entrance_features'>,
  | 'id' | 'entrance_id' | 'feature_key' | 'feature_label' | 'display_order' | 'access_value'
  | 'evidence_status' | 'observation' | 'source_description' | 'source_url' | 'verification_note'
  | 'verification_url' | 'checked_at' | 'reported_at' | 'last_reviewed_at'
>
type CorrectionReportRow = Pick<
  Tables<'correction_reports'>,
  | 'id' | 'building_id' | 'entrance_id' | 'feature_key' | 'feature_label' | 'suggested_value'
  | 'message' | 'source_description' | 'source_url' | 'status' | 'submitted_at' | 'reviewed_at'
  | 'verification_note' | 'verification_url' | 'superseded_by'
>

// The database limits `buildings.icon` to the same names; anything else falls
// back to the plain building icon.
export function toBuildingIconName(value: string): BuildingIconName {
  return (buildingIconNames as readonly string[]).includes(value) ? value as BuildingIconName : 'building'
}

function requireSupabase() {
  if (!supabase) throw new Error('Shared database is not configured.')
  return supabase
}

function toFeature(row: EntranceFeatureRow): DemoFeature {
  return {
    key: row.feature_key,
    label: row.feature_label,
    status: row.evidence_status,
    value: row.access_value,
    observation: row.observation,
    sourceDescription: row.source_description,
    sourceUrl: row.source_url,
    verificationNote: row.verification_note,
    verificationUrl: row.verification_url,
    checkedAt: row.checked_at,
    reportedAt: row.reported_at,
    lastReviewedAt: row.last_reviewed_at,
  }
}

export async function loadSharedDirectory(): Promise<DemoBuilding[]> {
  const client = requireSupabase()
  const [buildingResult, entranceResult, featureResult] = await Promise.all([
    client.from('buildings').select('id,name,description,area,image_path,icon').order('name'),
    client.from('entrances').select('id,building_id,label,location_description'),
    client
      .from('entrance_features')
      .select('id,entrance_id,feature_key,feature_label,display_order,access_value,evidence_status,observation,source_description,source_url,verification_note,verification_url,checked_at,reported_at,last_reviewed_at')
      .order('display_order'),
  ])

  if (buildingResult.error) throw buildingResult.error
  if (entranceResult.error) throw entranceResult.error
  if (featureResult.error) throw featureResult.error

  const buildings: BuildingRow[] = buildingResult.data ?? []
  const entrances: EntranceRow[] = entranceResult.data ?? []
  const features: EntranceFeatureRow[] = featureResult.data ?? []

  return buildings.map((building) => ({
    id: building.id,
    name: building.name,
    description: building.description,
    area: building.area,
    imagePath: building.image_path,
    icon: toBuildingIconName(building.icon),
    entrances: entrances
      .filter((entrance) => entrance.building_id === building.id)
      .map((entrance) => ({
        id: entrance.id,
        label: entrance.label,
        locationDescription: entrance.location_description,
        features: features
          .filter((feature) => feature.entrance_id === entrance.id)
          .map(toFeature),
      })),
  }))
}

function toReport(row: CorrectionReportRow): FeatureReport {
  return {
    id: row.id,
    buildingId: row.building_id,
    entranceId: row.entrance_id,
    featureKey: row.feature_key,
    featureLabel: row.feature_label,
    suggestedValue: row.suggested_value,
    message: row.message,
    sourceDescription: row.source_description,
    sourceUrl: row.source_url,
    reviewStatus: row.status,
    submittedAt: row.submitted_at,
    reviewedAt: row.reviewed_at,
    verificationNote: row.verification_note,
    verificationUrl: row.verification_url,
    supersededBy: row.superseded_by,
  }
}

export async function submitSharedReport(
  report: Omit<FeatureReport, 'id' | 'reviewStatus' | 'submittedAt' | 'reviewedAt'>,
) {
  const { error } = await requireSupabase().from('correction_reports').insert({
    building_id: report.buildingId,
    entrance_id: report.entranceId,
    feature_key: report.featureKey,
    // feature_label is filled in by the database from entrance_features.
    suggested_value: report.suggestedValue,
    message: report.message,
    source_description: report.sourceDescription,
    source_url: report.sourceUrl,
  })
  if (error) throw error
}

export async function loadReviewerReports(): Promise<FeatureReport[]> {
  const { data, error } = await requireSupabase()
    .from('correction_reports')
    .select('id,building_id,entrance_id,feature_key,feature_label,suggested_value,message,source_description,source_url,status,submitted_at,reviewed_at,verification_note,verification_url,superseded_by')
    .order('submitted_at', { ascending: false })
  if (error) throw error
  const rows: CorrectionReportRow[] = data ?? []
  return rows.map(toReport)
}

export async function checkReviewerAccess(user: Pick<User, 'id'>): Promise<boolean> {
  const { data, error } = await requireSupabase().rpc('is_entryatlas_reviewer')
  if (error) throw error
  return data === true && Boolean(user.id)
}

export async function signInReviewer(email: string, password: string): Promise<User> {
  const { data, error } = await requireSupabase().auth.signInWithPassword({ email, password })
  if (error) throw error
  return data.user
}

export async function signOutReviewer() {
  const { error } = await requireSupabase().auth.signOut()
  if (error) throw error
}

export type ReviewDecision = 'reported' | 'verified' | 'rejected'

export type ReviewerCheck = {
  // What the reviewer checked themselves, and how. Required for Verified.
  note: string
  url: string
}

export async function reviewSharedReport(
  reportId: string,
  decision: ReviewDecision,
  check: ReviewerCheck,
) {
  const { error } = await requireSupabase().rpc('review_correction', {
    report_id: reportId,
    decision,
    verification_note: check.note.trim() || undefined,
    verification_url: check.url.trim() || undefined,
  })
  if (error) throw error
}

export function subscribeToSharedFeatureChanges(onChange: () => void) {
  if (!supabase) return () => undefined
  const client = supabase
  const channel = client
    .channel('entryatlas-shared-directory')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'entrance_features' },
      onChange,
    )
    .subscribe()

  return () => {
    void client.removeChannel(channel)
  }
}
