import type { User } from '@supabase/supabase-js'
import { buildingIconNames, type BuildingIconName, type DemoBuilding, type DemoFeature } from '../data/buildings'
import type { Tables } from './database.types'
import type { FeatureReport } from '../components/FeatureReportForm'
import { pageRange, type InboxPage, type InboxTab, type ReportPage } from './reportPages'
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
  | 'verification_note' | 'verification_url' | 'superseded_by' | 'rejection_reason'
> & {
  // The feature as it was just before this report was applied (reviewers only).
  entrance_feature_history?: Array<Pick<Tables<'entrance_feature_history'>, 'access_value' | 'evidence_status'>>
}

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

const featureColumns =
  'id,entrance_id,feature_key,feature_label,display_order,access_value,evidence_status,observation,source_description,source_url,verification_note,verification_url,checked_at,reported_at,last_reviewed_at'

type NestedBuildingRow = BuildingRow & {
  entrances: Array<Omit<EntranceRow, 'building_id'> & { entrance_features: EntranceFeatureRow[] }>
}

/** The whole directory in one request: buildings with their entrances and features nested. */
export async function loadSharedDirectory(): Promise<DemoBuilding[]> {
  const { data, error } = await requireSupabase()
    .from('buildings')
    .select(`id,name,description,area,image_path,icon,entrances(id,label,location_description,entrance_features(${featureColumns}))`)
    .order('name')
    .order('id', { referencedTable: 'entrances' })
    .order('display_order', { referencedTable: 'entrances.entrance_features' })
  if (error) throw error

  const buildings: NestedBuildingRow[] = data ?? []
  return buildings.map((building) => ({
    id: building.id,
    name: building.name,
    description: building.description,
    area: building.area,
    imagePath: building.image_path,
    icon: toBuildingIconName(building.icon),
    entrances: (building.entrances ?? []).map((entrance) => ({
      id: entrance.id,
      label: entrance.label,
      locationDescription: entrance.location_description,
      features: (entrance.entrance_features ?? []).map(toFeature),
    })),
  }))
}

/**
 * Puts changed feature rows into the directory without reloading it. Returns
 * null when a row belongs to no known entrance or feature, so the caller
 * should reload everything instead.
 */
export function applyFeatureRows(buildings: DemoBuilding[], rows: EntranceFeatureRow[]): DemoBuilding[] | null {
  let next = buildings
  for (const row of rows) {
    let found = false
    next = next.map((building) => {
      if (!building.entrances.some((entrance) => entrance.id === row.entrance_id)) return building
      return {
        ...building,
        entrances: building.entrances.map((entrance) => {
          if (entrance.id !== row.entrance_id) return entrance
          return {
            ...entrance,
            features: entrance.features.map((feature) => {
              if (feature.key !== row.feature_key) return feature
              found = true
              return toFeature(row)
            }),
          }
        }),
      }
    })
    if (!found) return null
  }
  return next
}

function toReport(row: CorrectionReportRow): FeatureReport {
  const before = row.entrance_feature_history?.[0]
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
    rejectionReason: row.rejection_reason,
    previousValue: before?.access_value ?? null,
    previousStatus: before?.evidence_status ?? null,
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

const reportColumns =
  'id,building_id,entrance_id,feature_key,feature_label,suggested_value,message,source_description,source_url,status,submitted_at,reviewed_at,verification_note,verification_url,superseded_by,rejection_reason'

/** One page of the reviewer inbox, in the order sortInboxReports() describes. */
export async function loadReviewerReports(tab: InboxTab, page: number): Promise<InboxPage> {
  const client = requireSupabase()
  const [from, to] = pageRange(page)
  const base = client
    .from('correction_reports')
    .select(`${reportColumns},entrance_feature_history(access_value,evidence_status)`, { count: 'exact' })
  const listQuery = tab === 'pending'
    ? base.eq('status', 'pending').order('submitted_at', { ascending: true })
    : base.neq('status', 'pending').order('reviewed_at', { ascending: false, nullsFirst: false }).order('submitted_at', { ascending: false })
  const [list, pending] = await Promise.all([
    listQuery.range(from, to),
    tab === 'pending'
      ? null
      : client.from('correction_reports').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
  ])
  if (list.error) throw list.error
  if (pending?.error) throw pending.error
  const rows: CorrectionReportRow[] = list.data ?? []
  const total = list.count ?? rows.length
  return {
    reports: rows.map(toReport),
    total,
    pendingTotal: pending ? pending.count ?? 0 : total,
  }
}

/** One page of the reports the signed-in user sent, newest first. */
export async function loadMyReports(userId: string, page: number): Promise<ReportPage> {
  const [from, to] = pageRange(page)
  const { data, error, count } = await requireSupabase()
    .from('correction_reports')
    .select(reportColumns, { count: 'exact' })
    .eq('submitted_by', userId)
    .order('submitted_at', { ascending: false })
    .range(from, to)
  if (error) throw error
  const rows: CorrectionReportRow[] = data ?? []
  return { reports: rows.map(toReport), total: count ?? rows.length }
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
  // Why the report is rejected. Required for Rejected; the reporter sees it.
  reason: string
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
    rejection_reason: decision === 'rejected' ? check.reason.trim() || undefined : undefined,
  })
  if (error) throw error
}

/** What changed in entrance_features since the last call: updated rows, or something only a reload can show. */
export type FeatureChanges = { rows: EntranceFeatureRow[]; needsReload: boolean }

/** How long to gather realtime events before passing them on. A review changes several rows at once. */
export const realtimeDebounceMs = 300

export function subscribeToSharedFeatureChanges(onChange: (changes: FeatureChanges) => void) {
  if (!supabase) return () => undefined
  const client = supabase
  let pending: FeatureChanges = { rows: [], needsReload: false }
  let timer: ReturnType<typeof setTimeout> | undefined

  const channel = client
    .channel('entryatlas-shared-directory')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'entrance_features' },
      (payload) => {
        if (payload.eventType === 'UPDATE' && payload.new && 'feature_key' in payload.new) {
          pending.rows.push(payload.new as EntranceFeatureRow)
        } else {
          pending.needsReload = true
        }
        clearTimeout(timer)
        timer = setTimeout(() => {
          const changes = pending
          pending = { rows: [], needsReload: false }
          onChange(changes)
        }, realtimeDebounceMs)
      },
    )
    .subscribe()

  return () => {
    clearTimeout(timer)
    void client.removeChannel(channel)
  }
}
