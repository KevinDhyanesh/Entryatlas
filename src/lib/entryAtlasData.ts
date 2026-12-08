import type { User } from '@supabase/supabase-js'
import type { AccessValue, DemoBuilding, DemoFeature, EvidenceState } from '../data/buildings'
import type { FeatureReport } from '../components/FeatureReportForm'
import { supabase } from './supabaseClient'

type BuildingRow = {
  id: string
  name: string
  description: string
  area: string
}

type EntranceRow = {
  id: string
  building_id: string
  label: string
  location_description: string
}

type EntranceFeatureRow = {
  id: string
  entrance_id: string
  feature_key: string
  feature_label: string
  display_order: number
  access_value: AccessValue
  evidence_status: EvidenceState
  observation: string | null
  source_description: string | null
  source_url: string | null
  verification_note: string | null
  verification_url: string | null
  checked_at: string | null
  reported_at: string | null
  last_reviewed_at: string | null
}

type CorrectionReportRow = {
  id: string
  building_id: string
  entrance_id: string
  feature_key: string
  feature_label: string
  suggested_value: AccessValue
  message: string
  source_description: string | null
  source_url: string | null
  status: FeatureReport['reviewStatus']
  submitted_at: string
  reviewed_at: string | null
  verification_note: string | null
  verification_url: string | null
  superseded_by: string | null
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
    client.from('buildings').select('id,name,description,area').order('name'),
    client.from('entrances').select('id,building_id,label,location_description'),
    client
      .from('entrance_features')
      .select('id,entrance_id,feature_key,feature_label,display_order,access_value,evidence_status,observation,source_description,source_url,verification_note,verification_url,checked_at,reported_at,last_reviewed_at')
      .order('display_order'),
  ])

  if (buildingResult.error) throw buildingResult.error
  if (entranceResult.error) throw entranceResult.error
  if (featureResult.error) throw featureResult.error

  const buildings = (buildingResult.data ?? []) as BuildingRow[]
  const entrances = (entranceResult.data ?? []) as EntranceRow[]
  const features = (featureResult.data ?? []) as EntranceFeatureRow[]

  return buildings.map((building) => ({
    ...building,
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
  return ((data ?? []) as CorrectionReportRow[]).map(toReport)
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
