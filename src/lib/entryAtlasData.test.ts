import { beforeEach, describe, expect, it, vi } from 'vitest'

// A small fake of the parts of the Supabase client that entryAtlasData uses.
const fake = vi.hoisted(() => {
  const tables: Record<string, { data: unknown[] | null; error: Error | null }> = {}
  const inserts: Array<{ table: string; row: unknown }> = []
  type RpcResult = { data: unknown; error: Error | null }
  const rpc = vi.fn<(name: string, args?: unknown) => Promise<RpcResult>>(async () => ({ data: true, error: null }))

  // Every query step is awaitable, like the real query builder.
  const from = (table: string) => {
    const query = () =>
      Object.assign(Promise.resolve(tables[table] ?? { data: [], error: null }), {
        order: query,
      })
    return {
      select: query,
      insert: (row: unknown) => {
        inserts.push({ table, row })
        return Promise.resolve({ error: tables[table]?.error ?? null })
      },
    }
  }

  return { tables, inserts, rpc, client: { from, rpc } }
})

vi.mock('./supabaseClient', () => ({ supabase: fake.client, supabaseConfigured: true }))

const data = await import('./entryAtlasData')

beforeEach(() => {
  for (const key of Object.keys(fake.tables)) delete fake.tables[key]
  fake.inserts.length = 0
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
    await data.reviewSharedReport('r1', 'verified', { note: '  Checked on site  ', url: ' https://example.test ' })
    expect(fake.rpc).toHaveBeenCalledWith('review_correction', {
      report_id: 'r1',
      decision: 'verified',
      verification_note: 'Checked on site',
      verification_url: 'https://example.test',
    })
  })

  it('leaves a blank note and link out so the database can reject an empty Verified', async () => {
    await data.reviewSharedReport('r1', 'reported', { note: '   ', url: '' })
    expect(fake.rpc).toHaveBeenCalledWith('review_correction', {
      report_id: 'r1',
      decision: 'reported',
      verification_note: undefined,
      verification_url: undefined,
    })
  })

  it('throws the database error', async () => {
    fake.rpc.mockResolvedValueOnce({ data: null, error: new Error('Reviewer access required') })
    await expect(data.reviewSharedReport('r1', 'rejected', { note: '', url: '' })).rejects.toThrow(
      'Reviewer access required',
    )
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
