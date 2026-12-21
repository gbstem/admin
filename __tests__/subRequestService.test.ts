import { describe, it, expect, beforeEach, vi } from 'vitest'

const mockGet = vi.fn()
const mockQuery = {
  where: vi.fn(),
  orderBy: vi.fn(),
  limit: vi.fn(),
  offset: vi.fn(),
  get: (...args: any[]) => mockGet(...args),
}
const mockCollection = vi.fn()
const mockSearchCollection = vi.fn()

const mockGetUsers = vi.fn()

vi.mock('#lib/server/firebase.js', () => ({
  adminDb: {
    collection: (...args: any[]) => mockCollection(...args),
  },
  adminAuth: {
    getUsers: (...args: any[]) => mockGetUsers(...args),
  },
}))

vi.mock('#lib/server/search.js', () => ({
  searchCollection: (...args: any[]) => mockSearchCollection(...args),
}))

import { subRequestService } from '#lib/server/subRequestService.js'

const SEMESTER = 'Fall25'
const page = { semesterId: SEMESTER, limit: 25, offset: 0 }

const storedSubRequest = (overrides: Record<string, unknown> = {}) => ({
  classNumber: 2,
  course: 'Python 1',
  dateOfClass: { toDate: () => new Date('2026-09-30T18:00:00Z') },
  // The addresses the request was stored with, which the rows must ignore:
  // both instructors have since changed their accounts'.
  originalInstructorEmail: 'old-instructor@gbstem.org',
  originalInstructorUid: 'instructor-uid',
  subInstructorId: 'sub-uid',
  subInstructorFirstName: 'Patricia',
  subInstructorEmail: 'old-sub@gbstem.org',
  subRequestStatus: 'SubstituteFound',
  link: 'https://zoom.us/j/123',
  notes: 'Dentist appointment.',
  ...overrides,
})

describe('subRequestService (Data Access Layer)', () => {
  beforeEach(() => {
    mockCollection.mockReturnValue(mockQuery)
    mockQuery.where.mockReturnValue(mockQuery)
    mockQuery.orderBy.mockReturnValue(mockQuery)
    mockQuery.limit.mockReturnValue(mockQuery)
    mockQuery.offset.mockReturnValue(mockQuery)
    mockGet.mockResolvedValue({ docs: [] })
    mockGetUsers.mockResolvedValue({
      users: [
        { uid: 'instructor-uid', email: 'instructor@gbstem.org' },
        { uid: 'sub-uid', email: 'sub@gbstem.org' },
      ],
    })
  })

  describe('fetchSubRequests', () => {
    it("reads the given semester's subRequests collection", async () => {
      await subRequestService.fetchSubRequests(page)

      expect(mockCollection).toHaveBeenCalledWith(
        'semesters/Fall25/subRequests',
      )
    })

    it('reads the whole semester, with no date floor', async () => {
      await subRequestService.fetchSubRequests(page)

      expect(mockQuery.where).not.toHaveBeenCalled()
    })

    it('narrows to a course when one is given', async () => {
      await subRequestService.fetchSubRequests({
        ...page,
        course: 'Scratch 1',
      })

      expect(mockQuery.where).toHaveBeenCalledWith('course', '==', 'Scratch 1')
    })

    it.each([null, undefined, '', 'all'])(
      'does not filter by course for %p',
      async (course) => {
        await subRequestService.fetchSubRequests({
          ...page,
          course,
        })

        expect(mockQuery.where).not.toHaveBeenCalledWith(
          'course',
          expect.anything(),
          expect.anything(),
        )
      },
    )

    it('orders latest session first and applies the page window', async () => {
      await subRequestService.fetchSubRequests({
        semesterId: SEMESTER,
        limit: 10,
        offset: 20,
      })

      expect(mockQuery.orderBy).toHaveBeenCalledWith('dateOfClass', 'desc')
      expect(mockQuery.limit).toHaveBeenCalledWith(10)
      expect(mockQuery.offset).toHaveBeenCalledWith(20)
    })

    it('maps documents to log rows', async () => {
      mockGet.mockResolvedValue({
        docs: [{ id: 'req-1', data: () => storedSubRequest() }],
      })

      const rows = await subRequestService.fetchSubRequests(page)

      expect(rows).toEqual([
        {
          id: 'req-1',
          classNumber: 2,
          course: 'Python 1',
          dateOfClass: new Date('2026-09-30T18:00:00Z'),
          originalInstructorEmail: 'instructor@gbstem.org',
          originalInstructorUid: 'instructor-uid',
          subInstructorId: 'sub-uid',
          subInstructorFirstName: 'Patricia',
          subInstructorEmail: 'sub@gbstem.org',
          subRequestStatus: 'SubstituteFound',
          link: 'https://zoom.us/j/123',
          notes: 'Dentist appointment.',
        },
      ])
    })

    it('defaults a missing originalInstructorUid to an empty string', async () => {
      mockGet.mockResolvedValue({
        docs: [
          {
            id: 'legacy',
            data: () => storedSubRequest({ originalInstructorUid: undefined }),
          },
        ],
      })

      const [row] = await subRequestService.fetchSubRequests(page)

      expect(row.originalInstructorUid).toBe('')
    })

    it('propagates a failed query so the page can report it', async () => {
      mockGet.mockRejectedValue(new Error('Firestore boom'))

      await expect(subRequestService.fetchSubRequests(page)).rejects.toThrow(
        'Firestore boom',
      )
    })
  })

  describe('searchSubRequests', () => {
    it("searches the given semester's sub requests with the query", async () => {
      mockSearchCollection.mockResolvedValue([])

      await subRequestService.searchSubRequests(SEMESTER, 'Python')

      expect(mockSearchCollection).toHaveBeenCalledWith(
        'semesters/Fall25/subRequests',
        'Python',
      )
    })

    it('uses the hit objectID as the row id', async () => {
      mockSearchCollection.mockResolvedValue([
        { ...storedSubRequest(), objectID: 'req-9' },
      ])

      const [row] = await subRequestService.searchSubRequests(
        SEMESTER,
        'Python',
      )

      expect(row.id).toBe('req-9')
    })

    // Search hits don't carry Firestore Timestamps: searchCollection hands
    // back Dates. The conversion also accepts epoch numbers and ISO strings.
    it.each([
      ['a Date', new Date('2026-09-30T18:00:00Z')],
      ['an epoch number', Date.parse('2026-09-30T18:00:00Z')],
      ['an ISO string', '2026-09-30T18:00:00Z'],
    ])('reads a session date given as %s', async (_label, dateOfClass) => {
      mockSearchCollection.mockResolvedValue([
        { ...storedSubRequest({ dateOfClass }), objectID: 'req-9' },
      ])

      const [row] = await subRequestService.searchSubRequests(
        SEMESTER,
        'Python',
      )

      expect(row.dateOfClass).toEqual(new Date('2026-09-30T18:00:00Z'))
    })

    // A bad date used to become an Invalid Date, which the page's CSV export
    // crashes on (`toISOString()` throws).
    it.each([
      ['missing', undefined],
      ['unparseable', 'not a date'],
    ])(
      'gives a null session date when it is %s',
      async (_label, dateOfClass) => {
        mockSearchCollection.mockResolvedValue([
          { ...storedSubRequest({ dateOfClass }), objectID: 'req-9' },
        ])

        const [row] = await subRequestService.searchSubRequests(
          SEMESTER,
          'Python',
        )

        expect(row.dateOfClass).toBeNull()
      },
    )
  })
})
