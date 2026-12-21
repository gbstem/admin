import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest'

type FirestoreDoc = { id: string; data: () => Record<string, unknown> }

const { mockGet, mockCollection } = vi.hoisted(() => {
  const mockGet = vi.fn<() => Promise<{ docs: FirestoreDoc[] }>>()
  return { mockGet, mockCollection: vi.fn(() => ({ get: mockGet })) }
})

vi.mock('#lib/server/firebase.js', () => ({
  adminDb: { collection: mockCollection },
}))

const docs: FirestoreDoc[] = [
  {
    id: 'doc1',
    data: () => ({
      name: 'Alice Smith',
      email: 'alice@example.com',
      grade: 7,
      parent: { firstName: 'Carol' },
      submittedAt: { toDate: () => new Date('2026-09-30T18:00:00Z') },
    }),
  },
  {
    id: 'doc2',
    data: () => ({ name: 'Bob Jones', email: 'bob@example.com', grade: 5 }),
  },
]

describe('searchCollection', () => {
  let searchCollection: typeof import('../src/lib/server/search').searchCollection
  let originalEnv: string | undefined

  beforeAll(async () => {
    // The module skips its cache under NODE_ENV=test; import it as production
    // so the cache tests exercise the real behaviour.
    originalEnv = process.env.NODE_ENV
    process.env.NODE_ENV = 'production'
    vi.resetModules()
    searchCollection = (await import('../src/lib/server/search'))
      .searchCollection
  })

  afterAll(() => {
    process.env.NODE_ENV = originalEnv
  })

  // Each test uses its own collection path so cache entries don't carry over.
  const run = (path: string, query: string) => {
    mockGet.mockResolvedValue({ docs })
    return searchCollection<Record<string, unknown>>(path, query)
  }

  it('matches a substring of any field, case-insensitively', async () => {
    const results = await run('semesters/Fall26/a', 'aLiCe')

    expect(results.map((r) => r.objectID)).toEqual(['doc1'])
    expect(results[0].name).toBe('Alice Smith')
  })

  it('matches numbers and fields nested in objects', async () => {
    expect(
      (await run('semesters/Fall26/b', '5')).map((r) => r.objectID),
    ).toEqual(['doc2'])
    expect(
      (await run('semesters/Fall26/c', 'carol')).map((r) => r.objectID),
    ).toEqual(['doc1'])
  })

  it('converts Firestore Timestamps to Dates', async () => {
    const [hit] = await run('semesters/Fall26/d', 'alice')

    expect(hit.submittedAt).toEqual(new Date('2026-09-30T18:00:00Z'))
  })

  it('returns nothing when no field matches', async () => {
    expect(await run('semesters/Fall26/e', 'zzz')).toEqual([])
  })

  it('reads the collection at the given path', async () => {
    await run('semesters/Spring26/registrations', 'Alice')

    expect(mockCollection).toHaveBeenCalledWith(
      'semesters/Spring26/registrations',
    )
  })

  it('reuses a recent read of the same collection', async () => {
    await run('semesters/Fall26/f', 'Alice')
    await run('semesters/Fall26/f', 'Bob')

    expect(mockGet).toHaveBeenCalledTimes(1)
  })

  it('caches per collection path so different semesters do not collide', async () => {
    await run('semesters/Fall25/registrations', 'Alice')
    await run('semesters/Spring25/registrations', 'Alice')

    expect(mockGet).toHaveBeenCalledTimes(2)
  })
})
