import { beforeEach, describe, expect, it, vi } from 'vitest'

// A small fake of the parts of the Supabase client that entryAtlasData uses.
const fake = vi.hoisted(() => {
  const tables: Record<string, { data: unknown[] | null; error: Error | null; count?: number }> = {}
  const inserts: Array<{ table: string; row: unknown }> = []
  // Each filter, order and range call, as [table, method, ...args].
  const calls: unknown[][] = []
  type RpcResult = { data: unknown; error: Error | null }
  const rpc = vi.fn<(name: string, args?: unknown) => Promise<RpcResult>>(async () => ({ data: true, error: null }))

  // Every query step is awaitable, like the real query builder.
  const from = (table: string) => {
    const step = (method: string) => (...args: unknown[]) => {
      calls.push([table, method, ...args])
      return query()
    }
    const query = (): unknown =>
      Object.assign(Promise.resolve(tables[table] ?? { data: [], error: null }), {
        order: step('order'),
        eq: step('eq'),
        neq: step('neq'),
        range: step('range'),
      })
    return {
      select: step('select'),
      insert: (row: unknown) => {
        inserts.push({ table, row })
        return Promise.resolve({ error: tables[table]?.error ?? null })
      },
    }
  }

  return { tables, inserts, calls, rpc, client: { from, rpc } }
})

vi.mock('./supabaseClient', () => ({ supabase: fake.client, supabaseConfigured: true }))

const data = await import('./entryAtlasData')

beforeEach(() => {
  for (const key of Object.keys(fake.tables)) delete fake.tables[key]
  fake.inserts.length = 0
  fake.calls.length = 0
  fake.rpc.mockClear()
})

describe('loadSharedDirectory', () => {
  it('nests entrances and features under their building and maps the columns', async () => {
    fake.tables.buildings = {
      data: [
        { id: 'arts-hall', name: 'Arts Hall', description: 'Studios', area: 'Garden Walk', image_path: '', icon: 'not-an-icon' },
        { id: 'north-library', name: 'North Library', description: 'Books', area: 'North Quad', image_path: '/images/north-library.jpg', icon: 'library' },
      ],
      error: null,
    }
    fake.tables.entrances = {
      data: [
        { id: 'north-library-main', building_id: 'north-library', label: 'Main entrance', location_description: 'Front' },
      ],
      error: null,
    }
    fake.tables.entrance_features = {
      data: [
        {
          id: 'f1',
          entrance_id: 'north-library-main',
          feature_key: 'ramp',
          feature_label: 'Ramp',
          display_order: 8,
          access_value: 'yes',
          evidence_status: 'verified',
          observation: 'Ramp on the left',
          source_description: 'Site visit',
          source_url: null,
          verification_note: 'Walked it',
          verification_url: 'https://example.test/photo',
          checked_at: '2026-12-01T10:00:00Z',
          reported_at: '2026-11-30T10:00:00Z',
          last_reviewed_at: '2026-12-01T10:00:00Z',
        },
      ],
      error: null,
    }

    const buildings = await data.loadSharedDirectory()

    expect(buildings.map((building) => building.id)).toEqual(['arts-hall', 'north-library'])
    expect(buildings[0].entrances).toEqual([])
    // Image and icon come from the database; an unknown icon name falls back.
    expect(buildings[0]).toMatchObject({ imagePath: '', icon: 'building' })
    expect(buildings[1]).toMatchObject({ imagePath: '/images/north-library.jpg', icon: 'library' })
    expect(buildings[1].entrances).toEqual([
      {
        id: 'north-library-main',
        label: 'Main entrance',
        locationDescription: 'Front',
        features: [
          {
            key: 'ramp',
            label: 'Ramp',
            status: 'verified',
            value: 'yes',
            observation: 'Ramp on the left',
            sourceDescription: 'Site visit',
            sourceUrl: null,
            verificationNote: 'Walked it',
            verificationUrl: 'https://example.test/photo',
            checkedAt: '2026-12-01T10:00:00Z',
            reportedAt: '2026-11-30T10:00:00Z',
            lastReviewedAt: '2026-12-01T10:00:00Z',
          },
        ],
      },
    ])
  })

  it('passes database errors on instead of showing an empty directory', async () => {
    fake.tables.entrances = { data: null, error: new Error('permission denied for table entrances') }
    await expect(data.loadSharedDirectory()).rejects.toThrow('permission denied')
  })
})

describe('submitSharedReport', () => {
  it('leaves feature_label for the database to fill in', async () => {
    await data.submitSharedReport({
      buildingId: 'north-library',
      entranceId: 'north-library-main',
      featureKey: 'ramp',
      featureLabel: 'Anything the form shows',
      suggestedValue: 'yes',
      message: 'There is a ramp',
      sourceDescription: null,
      sourceUrl: null,
    })

    expect(fake.inserts).toEqual([
      {
        table: 'correction_reports',
        row: {
          building_id: 'north-library',
          entrance_id: 'north-library-main',
          feature_key: 'ramp',
          suggested_value: 'yes',
          message: 'There is a ramp',
          source_description: null,
          source_url: null,
        },
      },
    ])
  })

  it('throws when the database refuses the report', async () => {
    fake.tables.correction_reports = { data: null, error: new Error('rate limit') }
    await expect(
      data.submitSharedReport({
        buildingId: 'b',
        entranceId: 'e',
        featureKey: 'ramp',
        featureLabel: 'Ramp',
        suggestedValue: 'no',
        message: 'No ramp',
        sourceDescription: null,
        sourceUrl: null,
      }),
    ).rejects.toThrow('rate limit')
  })
})

describe('reviewSharedReport', () => {
  it('sends the trimmed note and link with the decision', async () => {
    await data.reviewSharedReport('r1', 'verified', { note: '  Checked on site  ', url: ' https://example.test ', reason: 'ignored' })
    expect(fake.rpc).toHaveBeenCalledWith('review_correction', {
      report_id: 'r1',
      decision: 'verified',
      verification_note: 'Checked on site',
      verification_url: 'https://example.test',
      rejection_reason: undefined,
    })
  })

  it('sends the trimmed reason with a rejection', async () => {
    await data.reviewSharedReport('r1', 'rejected', { note: '', url: '', reason: '  Duplicate of another report  ' })
    expect(fake.rpc).toHaveBeenCalledWith('review_correction', {
      report_id: 'r1',
      decision: 'rejected',
      verification_note: undefined,
      verification_url: undefined,
      rejection_reason: 'Duplicate of another report',
    })
  })

  it('leaves a blank note and link out so the database can reject an empty Verified', async () => {
    await data.reviewSharedReport('r1', 'reported', { note: '   ', url: '', reason: '' })
    expect(fake.rpc).toHaveBeenCalledWith('review_correction', {
      report_id: 'r1',
      decision: 'reported',
      verification_note: undefined,
      verification_url: undefined,
      rejection_reason: undefined,
    })
  })

  it('throws the database error', async () => {
    fake.rpc.mockResolvedValueOnce({ data: null, error: new Error('Reviewer access required') })
    await expect(data.reviewSharedReport('r1', 'rejected', { note: '', url: '', reason: 'No' })).rejects.toThrow(
      'Reviewer access required',
    )
  })
})

const reportRow = {
  id: 'r1',
  building_id: 'north-library',
  entrance_id: 'north-library-main',
  feature_key: 'ramp',
  feature_label: 'Ramp',
  suggested_value: 'yes',
  message: 'Ramp by the door',
  source_description: null,
  source_url: null,
  status: 'reported',
  submitted_at: '2026-12-01T09:00:00.000Z',
  reviewed_at: '2026-12-02T09:00:00.000Z',
  verification_note: null,
  verification_url: null,
  superseded_by: null,
  rejection_reason: null,
  entrance_feature_history: [{ access_value: 'unknown', evidence_status: 'unknown' }],
}

describe('loadReviewerReports', () => {
  it('loads one page of pending reports, oldest first, and counts them', async () => {
    fake.tables.correction_reports = { data: [{ ...reportRow, status: 'pending', entrance_feature_history: [] }], error: null, count: 41 }
    const page = await data.loadReviewerReports('pending', 2)
    expect(page).toMatchObject({ total: 41, pendingTotal: 41 })
    expect(page.reports[0]).toMatchObject({ id: 'r1', reviewStatus: 'pending', previousValue: null })
    expect(fake.calls).toContainEqual(['correction_reports', 'eq', 'status', 'pending'])
    expect(fake.calls).toContainEqual(['correction_reports', 'order', 'submitted_at', { ascending: true }])
    expect(fake.calls).toContainEqual(['correction_reports', 'range', 40, 59])
  })

  it('shows the value from before the review on reviewed reports', async () => {
    fake.tables.correction_reports = { data: [reportRow], error: null, count: 1 }
    const page = await data.loadReviewerReports('reviewed', 0)
    expect(page.reports[0]).toMatchObject({ reviewStatus: 'reported', previousValue: 'unknown', previousStatus: 'unknown' })
    expect(fake.calls).toContainEqual(['correction_reports', 'neq', 'status', 'pending'])
  })

  it('throws the database error', async () => {
    fake.tables.correction_reports = { data: null, error: new Error('permission denied') }
    await expect(data.loadReviewerReports('pending', 0)).rejects.toThrow('permission denied')
  })
})

describe('loadMyReports', () => {
  it("loads only the signed-in user's reports, newest first, with the rejection reason", async () => {
    fake.tables.correction_reports = {
      data: [{ ...reportRow, status: 'rejected', rejection_reason: 'Duplicate', entrance_feature_history: undefined }],
      error: null,
      count: 1,
    }
    const page = await data.loadMyReports('u1', 0)
    expect(page.total).toBe(1)
    expect(page.reports[0]).toMatchObject({ reviewStatus: 'rejected', rejectionReason: 'Duplicate' })
    expect(fake.calls).toContainEqual(['correction_reports', 'eq', 'submitted_by', 'u1'])
    expect(fake.calls).toContainEqual(['correction_reports', 'order', 'submitted_at', { ascending: false }])
  })
})

describe('checkReviewerAccess', () => {
  it('is true only when the database says so', async () => {
    fake.rpc.mockResolvedValueOnce({ data: true, error: null })
    await expect(data.checkReviewerAccess({ id: 'u1' })).resolves.toBe(true)
    fake.rpc.mockResolvedValueOnce({ data: false, error: null })
    await expect(data.checkReviewerAccess({ id: 'u1' })).resolves.toBe(false)
    expect(fake.rpc).toHaveBeenCalledWith('is_entryatlas_reviewer')
  })
})
