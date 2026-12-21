/**
 * @vitest-environment node
 */
import {
  describe,
  it,
  expect,
  beforeEach,
  afterEach,
  vi,
  type Mock,
} from 'vitest'

// The routes answer with Fetch API `Response`s, which jsdom does not provide.
vi.mock('svelte/store', () => ({
  writable: (val: any) => ({
    subscribe: (fn: any) => {
      fn(val)
      return () => {}
    },
    set: () => {},
    update: () => {},
  }),
  readable: (val: any) => ({
    subscribe: (fn: any) => {
      fn(val)
      return () => {}
    },
  }),
  get: (store: any) => {
    let val: any
    store.subscribe((v: any) => {
      val = v
    })()
    return val
  },
}))

// Mock SvelteKit
vi.mock('@sveltejs/kit', () => ({
  error: (status: number, message: any) => ({
    status,
    message,
    __isSvelteKitError: true,
  }),
  redirect: (status: number, location: string) => ({
    status,
    location,
    __isSvelteKitRedirect: true,
  }),
  fail: (status: number, data: any) => ({
    status,
    data,
    __isSvelteKitFail: true,
  }),
  isHttpError: (err: any) =>
    err && (err.__isSvelteKitError || (err.status && err.body)),
}))

// Mock lodash-es
vi.mock('lodash-es', () => ({
  capitalize: (str: string) => str.charAt(0).toUpperCase() + str.slice(1),
  lowerCase: (str: string) => str.replace(/[-_]/g, ' ').toLowerCase(),
  at: (array: any[], index: number) => array[index],
}))

// Mock algoliasearch
const mockSearchSingleIndex = vi.fn(async () => ({ hits: [] }))
vi.mock('algoliasearch', () => {
  return {
    algoliasearch: vi.fn(() => ({
      searchSingleIndex: mockSearchSingleIndex,
    })),
  }
})

// Mock firebase-admin
// vi.hoisted because the #lib/server/firebase.js mock below hands these to
// the routes as soon as they are imported.
const { mockAdminAuth, mockDoc, mockCollection, mockAdminDb } = vi.hoisted(
  () => {
    const mockAdminAuth = {
      verifyIdToken: vi.fn(),
      createSessionCookie: vi.fn(),
      verifySessionCookie: vi.fn(),
      getUser: vi.fn(),
      getUsers: vi.fn(async (_ids: { uid: string }[]) => ({
        users: [] as { uid: string; email: string }[],
      })),
      createUser: vi.fn(),
      setCustomUserClaims: vi.fn(),
      deleteUser: vi.fn(),
      generateEmailVerificationLink: vi.fn(async () => 'http://link'),
      generateVerifyAndChangeEmailLink: vi.fn(async () => 'http://link'),
      generatePasswordResetLink: vi.fn(async () => 'http://link'),
    }

    const mockDoc = (id = 'id123') => ({
      id,
      exists: true,
      data: () => ({
        html: 'Hello {{action.link}}',
        checkedIn: true,
        checkedInAt: { toDate: () => new Date() },
        food: {},
      }),
      get: vi.fn(async () => ({
        exists: true,
        data: () => ({
          html: 'Hello {{action.link}}',
          checkedIn: true,
          checkedInAt: { toDate: () => new Date() },
          food: {},
        }),
      })),
      update: vi.fn(async () => undefined),
      set: vi.fn(async () => undefined),
    })

    const mockCollection = {
      get: vi.fn(async (): Promise<{ docs: any[] }> => ({
        docs: [
          {
            id: 'doc1',
            data: () => ({
              expires: { toDate: () => new Date() },
              timestamps: {
                updated: { toDate: () => new Date() },
                created: { toDate: () => new Date() },
              },
              meta: {
                decided: true,
              },
              attendanceList: { '1': { present: true } },
              meetingTimes: [],
              classDay1: 'Monday',
              classDay2: 'Wednesday',
              classTime1: '14:00',
              classTime2: '16:00',
              instructorFirstName: 'First',
              instructorLastName: 'Last',
              instructorEmail: 'inst@test.com',
              course: 'Math I',
              students: [],
              meetingLink: 'http://link',
              classStatuses: [],
            }),
          },
        ],
      })),
      doc: vi.fn((id) => mockDoc(id)),
      where: vi.fn(function (this: unknown) {
        return this
      }),
      orderBy: vi.fn(function (this: unknown) {
        return this
      }),
      startAfter: vi.fn(function (this: unknown) {
        return this
      }),
      limit: vi.fn(function (this: unknown) {
        return this
      }),
      offset: vi.fn(function (this: unknown) {
        return this
      }),
      add: vi.fn(async () => ({ id: 'new-mail-id' })),
    }

    const mockAdminDb = {
      collection: vi.fn(() => mockCollection),
      doc: vi.fn((id: string): any => mockDoc(id)),
      getAll: vi.fn(),
    }
    return { mockAdminAuth, mockDoc, mockCollection, mockAdminDb }
  },
)

// Shared helper for exercising the `catch` branch of a +page.server.ts load
// function's Firestore query, which none of the route tests below covered
// before: `mockCollection.get` is swapped for a rejecting mock just for the
// duration of `fn`, then restored, following the same save/restore pattern
// already used by the "loads empty list when course has no classes" test.
async function withRejectedCollectionGet(fn: () => Promise<void>) {
  const original = mockCollection.get
  mockCollection.get = vi.fn(async () => {
    throw new Error('Firestore boom')
  })
  try {
    await fn()
  } finally {
    mockCollection.get = original
  }
}

vi.mock('firebase-admin', () => ({
  initializeApp: vi.fn(),
  credential: { cert: vi.fn() },
}))

vi.mock('firebase-admin/auth', () => ({
  getAuth: vi.fn(() => mockAdminAuth),
}))

vi.mock('firebase-admin/firestore', () => ({
  DocumentReference: class {},
  Query: class {},
  CollectionReference: class {},
  getFirestore: vi.fn(() => mockAdminDb),
  FieldValue: {
    arrayUnion: vi.fn((...val) => val),
  },
}))

// The token-consuming transaction has its own suite (accountService.test.ts).
vi.mock('#lib/server/accountService.js', () => ({
  recordNewAccount: vi.fn(async () => undefined),
}))

// Mock verifyToken from #lib/server/firebase
vi.mock('#lib/server/firebase.js', () => ({
  adminAuth: mockAdminAuth,
  adminDb: mockAdminDb,
  verifyToken: vi.fn(async () => ({ role: 'admin' })),
  toDateSafe: vi.fn((timestamp, docId, field) => {
    if (timestamp && typeof timestamp.toDate === 'function') {
      return timestamp.toDate()
    }
    console.error(
      `[Firestore Data Error] doc ${docId} has a null/missing "${field}" timestamp; falling back to epoch.`,
    )
    return new Date(0)
  }),
}))

// Mocks for firebase/app, auth, firestore
vi.mock('firebase/app', () => ({
  initializeApp: vi.fn(),
  getApps: vi.fn(() => []),
}))
vi.mock('firebase/auth', () => ({
  getAuth: vi.fn(),
  onAuthStateChanged: vi.fn(),
}))
vi.mock('firebase/firestore', () => ({
  getFirestore: vi.fn(),
  doc: vi.fn(),
  getDoc: vi.fn(),
  getDocs: vi.fn(),
  collection: vi.fn(),
  setDoc: vi.fn(),
  updateDoc: vi.fn(),
  arrayUnion: vi.fn((...val) => val),
  Timestamp: class {
    constructor(
      public seconds: number,
      public nanoseconds: number,
    ) {}
    toDate() {
      return new Date(this.seconds * 1000)
    }
  },
}))

// Import routes
import { recordNewAccount } from '#lib/server/accountService.js'
import { verifyToken } from '#lib/server/firebase.js'
import { handle } from '../src/hooks.server'
import { currentSemester } from '../src/lib/data/collections'
import { load as emailVerifiedLayoutLoad } from '../src/routes/(signedIn)/(emailVerified)/+layout.server'
import { load as announcementsLoad } from '../src/routes/(signedIn)/(emailVerified)/announcements/+page.server'
import { load as applicationsLoad } from '../src/routes/(signedIn)/(emailVerified)/applications/+page.server'
import { load as classesLoad } from '../src/routes/(signedIn)/(emailVerified)/classes/+page.server'
import { load as instructorFeedbackLoad } from '../src/routes/(signedIn)/(emailVerified)/instructor-feedback/+page.server'
import { load as registrationsLoad } from '../src/routes/(signedIn)/(emailVerified)/registrations/+page.server'
import { load as studentFeedbackLoad } from '../src/routes/(signedIn)/(emailVerified)/student-feedback/+page.server'
import { load as studentsLoad } from '../src/routes/(signedIn)/(emailVerified)/students/+page.server'
import { load as subRequestsLoad } from '../src/routes/(signedIn)/(emailVerified)/sub-requests/+page.server'
import { load as tokensLoad } from '../src/routes/(signedIn)/(emailVerified)/tokens/+page.server'
import { load as signedInLayoutLoad } from '../src/routes/(signedIn)/+layout.server'
import { load as signedOutLayoutLoad } from '../src/routes/(signedOut)/+layout.server'
import {
  actions as signupActions,
  load as signupLoad,
} from '../src/routes/(signedOut)/signup/+page.server'
import { load as pageLoad } from '../src/routes/+page'
import {
  DELETE as authDELETE,
  POST as authPOST,
} from '../src/routes/api/auth/+server'

import MailService from '@sendgrid/mail'
import { POST as verifyEmailPOST } from '../src/routes/api/verifyEmail/+server'
import { POST as resetPasswordPOST } from '../src/routes/api/resetPassword/+server'
import { POST as remindInstructorPOST } from '../src/routes/api/remindInstructor/+server'
import { POST as remindStudentsPOST } from '../src/routes/api/remindStudents/+server'
import { POST as resolveEmailsPOST } from '../src/routes/api/resolveEmails/+server'
import { EMAIL_LOOKUP_REFUSED } from '#lib/server/emailIntents.js'

describe('routes load tests', () => {
  it('+page.ts load throws redirect', () => {
    expect(() => pageLoad()).toThrow(
      expect.objectContaining({ __isSvelteKitRedirect: true }),
    )
  })

  it('signedIn layout load redirects if no user', () => {
    expect(() => signedInLayoutLoad({ locals: { user: null } } as any)).toThrow(
      expect.objectContaining({ __isSvelteKitRedirect: true }),
    )
  })

  it('signedIn layout load returns user if present', () => {
    const res = signedInLayoutLoad({
      locals: { user: { role: 'admin' } },
    } as any)
    expect(res).toEqual({ user: { role: 'admin' } })
  })

  it('emailVerified layout load redirects if user email not verified', async () => {
    const parent = vi.fn(async () => ({}))
    await expect(
      emailVerifiedLayoutLoad({
        parent,
        locals: { user: { emailVerified: false } },
      } as any),
    ).rejects.toEqual(expect.objectContaining({ __isSvelteKitRedirect: true }))
  })

  it('emailVerified layout load resolves if email verified', async () => {
    const parent = vi.fn(async () => ({}))
    await expect(
      emailVerifiedLayoutLoad({
        parent,
        locals: { user: { emailVerified: true } },
      } as any),
    ).resolves.toBeUndefined()
  })

  it('signedOut layout load redirects if user logged in', () => {
    expect(() =>
      signedOutLayoutLoad({ locals: { user: { role: 'admin' } } } as any),
    ).toThrow(expect.objectContaining({ __isSvelteKitRedirect: true }))
  })

  it('signedOut layout load does not redirect if no user', () => {
    expect(
      signedOutLayoutLoad({ locals: { user: null } } as any),
    ).toBeUndefined()
  })
})

describe('applications route', () => {
  it('loads applications without search query', async () => {
    const url = new URL('http://localhost/?filter=undecided')
    const res = await applicationsLoad({ url, depends: vi.fn() } as any)
    expect(res).toHaveProperty('applications')
  })

  it('loads applications with search query', async () => {
    const url = new URL('http://localhost/?query=test')
    const res = await applicationsLoad({ url, depends: vi.fn() } as any)
    expect(res).toHaveProperty('applications')
  })

  it('queries the requested past semester when ?semester= is a known id', async () => {
    const url = new URL('http://localhost/?filter=complete&semester=Fall25')
    await applicationsLoad({ url, depends: vi.fn() } as any)
    expect(mockAdminDb.collection).toHaveBeenCalledWith(
      'semesters/Fall25/applications',
    )
  })

  it('falls back to the current semester when ?semester= is unknown', async () => {
    const url = new URL(
      'http://localhost/?filter=complete&semester=NotASemester',
    )
    await applicationsLoad({ url, depends: vi.fn() } as any)
    expect(mockAdminDb.collection).toHaveBeenCalledWith(
      `semesters/${currentSemester}/applications`,
    )
  })

  it('throws a 500 when the database query fails', async () => {
    await withRejectedCollectionGet(async () => {
      const url = new URL('http://localhost/?filter=undecided')
      await expect(
        applicationsLoad({ url, depends: vi.fn() } as any),
      ).rejects.toEqual(
        expect.objectContaining({ status: 500, __isSvelteKitError: true }),
      )
    })
  })

  // `searchIndex()` (src/lib/server/search.ts) always uses its local
  // Firestore-backed fallback under Vitest (NODE_ENV=test), never the real
  // Algolia client - so the search branch's catch block is only reachable
  // by making the local fallback's own `adminDb...get()` call fail, not by
  // rejecting the (unused-in-tests) Algolia mock.
  it('throws a 500 when the local fallback search fails', async () => {
    await withRejectedCollectionGet(async () => {
      const url = new URL('http://localhost/?query=test')
      await expect(
        applicationsLoad({ url, depends: vi.fn() } as any),
      ).rejects.toEqual(
        expect.objectContaining({ status: 500, __isSvelteKitError: true }),
      )
    })
  })
})

describe('classes route', () => {
  it('loads classes without search query', async () => {
    const url = new URL('http://localhost/?filter=Python+I')
    const res = await classesLoad({ url, depends: vi.fn() } as any)
    expect(res).toHaveProperty('classes')
  })

  it('throws a 500 when the database query fails', async () => {
    await withRejectedCollectionGet(async () => {
      const url = new URL('http://localhost/?filter=Python+I')
      await expect(
        classesLoad({ url, depends: vi.fn() } as any),
      ).rejects.toEqual(
        expect.objectContaining({ status: 500, __isSvelteKitError: true }),
      )
    })
  })

  // See the applications-route comment above: searchIndex() always runs its
  // local Firestore fallback under Vitest, so the search branch's catch is
  // reached via the same adminDb...get() failure, not an Algolia rejection.
  it('throws a 500 when the local fallback search fails', async () => {
    await withRejectedCollectionGet(async () => {
      const url = new URL('http://localhost/?query=test')
      await expect(
        classesLoad({ url, depends: vi.fn() } as any),
      ).rejects.toEqual(
        expect.objectContaining({ status: 500, __isSvelteKitError: true }),
      )
    })
  })

  it('loads classes with search query', async () => {
    const url = new URL('http://localhost/?query=test')
    const res = await classesLoad({ url, depends: vi.fn() } as any)
    expect(res).toHaveProperty('classes')
  })
})

describe('instructor-feedback route', () => {
  it('loads instructor feedback', async () => {
    const url = new URL('http://localhost/?filter=Scratch')
    const res = await instructorFeedbackLoad({
      url,
      depends: vi.fn(),
      locals: { user: { role: 'admin' } },
    } as any)
    expect(res).toHaveProperty('feedback')
  })

  it('loads instructor feedback with search query', async () => {
    const url = new URL('http://localhost/?query=test')
    const res = await instructorFeedbackLoad({
      url,
      depends: vi.fn(),
      locals: { user: { role: 'admin' } },
    } as any)
    expect(res).toHaveProperty('feedback')
  })

  it('throws a 500 when the database query fails', async () => {
    await withRejectedCollectionGet(async () => {
      const url = new URL('http://localhost/?filter=Scratch')
      await expect(
        instructorFeedbackLoad({
          url,
          depends: vi.fn(),
          locals: { user: { role: 'admin' } },
        } as any),
      ).rejects.toEqual(
        expect.objectContaining({ status: 500, __isSvelteKitError: true }),
      )
    })
  })

  it('throws a 500 when the local fallback search fails', async () => {
    await withRejectedCollectionGet(async () => {
      const url = new URL('http://localhost/?query=test')
      await expect(
        instructorFeedbackLoad({
          url,
          depends: vi.fn(),
          locals: { user: { role: 'admin' } },
        } as any),
      ).rejects.toEqual(
        expect.objectContaining({ status: 500, __isSvelteKitError: true }),
      )
    })
  })
})

describe('registrations route', () => {
  it('loads registrations without search query', async () => {
    const url = new URL('http://localhost/?filter=enrolled')
    const res = await registrationsLoad({ url, depends: vi.fn() } as any)
    expect(res).toHaveProperty('registrations')
  })

  it('loads registrations with search query', async () => {
    const url = new URL('http://localhost/?query=test')
    const res = await registrationsLoad({ url, depends: vi.fn() } as any)
    expect(res).toHaveProperty('registrations')
  })

  it('queries the requested past semester when ?semester= is a known id', async () => {
    const url = new URL('http://localhost/?filter=enrolled&semester=Fall25')
    await registrationsLoad({ url, depends: vi.fn() } as any)
    expect(mockAdminDb.collection).toHaveBeenCalledWith(
      'semesters/Fall25/registrations',
    )
  })

  it('falls back to the current semester when ?semester= is unknown', async () => {
    const url = new URL(
      'http://localhost/?filter=enrolled&semester=NotASemester',
    )
    await registrationsLoad({ url, depends: vi.fn() } as any)
    expect(mockAdminDb.collection).toHaveBeenCalledWith(
      `semesters/${currentSemester}/registrations`,
    )
  })

  it('throws a 500 when the database query fails', async () => {
    await withRejectedCollectionGet(async () => {
      const url = new URL('http://localhost/?filter=enrolled')
      await expect(
        registrationsLoad({ url, depends: vi.fn() } as any),
      ).rejects.toEqual(
        expect.objectContaining({ status: 500, __isSvelteKitError: true }),
      )
    })
  })

  it('throws a 500 when the local fallback search fails', async () => {
    await withRejectedCollectionGet(async () => {
      const url = new URL('http://localhost/?query=test')
      await expect(
        registrationsLoad({ url, depends: vi.fn() } as any),
      ).rejects.toEqual(
        expect.objectContaining({ status: 500, __isSvelteKitError: true }),
      )
    })
  })
})

describe('students route', () => {
  it('loads students without search query', async () => {
    const url = new URL('http://localhost/?filter=submitted')
    const res = await studentsLoad({ url, depends: vi.fn() } as any)
    expect(res).toHaveProperty('registrations')
  })

  it('loads students with search query', async () => {
    const url = new URL('http://localhost/?query=test')
    const res = await studentsLoad({ url, depends: vi.fn() } as any)
    expect(res).toHaveProperty('registrations')
  })

  it('loads students filtered by course', async () => {
    const url = new URL('http://localhost/?course=Math+I')
    const res = await studentsLoad({ url, depends: vi.fn() } as any)
    expect(res).toHaveProperty('registrations')
  })

  it('loads empty list when course has no classes', async () => {
    const url = new URL('http://localhost/?course=Nonexistent+Course')
    const originalGet = mockCollection.get
    mockCollection.get = vi.fn(async () => ({ docs: [] }))
    try {
      const res = await studentsLoad({ url, depends: vi.fn() } as any)
      expect(res).toHaveProperty('registrations')
      expect(res.registrations).toHaveLength(0)
    } finally {
      mockCollection.get = originalGet
    }
  })

  it('throws a 500 when the database query fails', async () => {
    await withRejectedCollectionGet(async () => {
      const url = new URL('http://localhost/?filter=submitted')
      await expect(
        studentsLoad({ url, depends: vi.fn() } as any),
      ).rejects.toEqual(
        expect.objectContaining({ status: 500, __isSvelteKitError: true }),
      )
    })
  })

  it('throws a 500 when the local fallback search fails', async () => {
    await withRejectedCollectionGet(async () => {
      const url = new URL('http://localhost/?query=test')
      await expect(
        studentsLoad({ url, depends: vi.fn() } as any),
      ).rejects.toEqual(
        expect.objectContaining({ status: 500, __isSvelteKitError: true }),
      )
    })
  })
})

describe('student-feedback route', () => {
  it('loads student feedback without search query', async () => {
    const url = new URL('http://localhost/?filter=Scratch')
    const res = await studentFeedbackLoad({
      url,
      depends: vi.fn(),
      locals: { user: { role: 'admin' } },
    } as any)
    expect(res).toHaveProperty('feedback')
  })

  it('loads student feedback with search query', async () => {
    const url = new URL('http://localhost/?query=test')
    const res = await studentFeedbackLoad({
      url,
      depends: vi.fn(),
      locals: { user: { role: 'admin' } },
    } as any)
    expect(res).toHaveProperty('feedback')
  })

  it('throws a 500 when the database query fails', async () => {
    await withRejectedCollectionGet(async () => {
      const url = new URL('http://localhost/?filter=Scratch')
      await expect(
        studentFeedbackLoad({
          url,
          depends: vi.fn(),
          locals: { user: { role: 'admin' } },
        } as any),
      ).rejects.toEqual(
        expect.objectContaining({ status: 500, __isSvelteKitError: true }),
      )
    })
  })

  it('throws a 500 when the local fallback search fails', async () => {
    await withRejectedCollectionGet(async () => {
      const url = new URL('http://localhost/?query=test')
      await expect(
        studentFeedbackLoad({
          url,
          depends: vi.fn(),
          locals: { user: { role: 'admin' } },
        } as any),
      ).rejects.toEqual(
        expect.objectContaining({ status: 500, __isSvelteKitError: true }),
      )
    })
  })
})

describe('sub-requests route', () => {
  it('loads sub requests without search query', async () => {
    const url = new URL('http://localhost/?filter=Scratch')
    const res = await subRequestsLoad({ url, depends: vi.fn() } as any)
    expect(res).toHaveProperty('subRequests')
  })

  it('loads sub requests with search query', async () => {
    const url = new URL('http://localhost/?query=test')
    const res = await subRequestsLoad({ url, depends: vi.fn() } as any)
    expect(res).toHaveProperty('subRequests')
  })

  it('queries the requested past semester when ?semester= is a known id', async () => {
    const url = new URL('http://localhost/?semester=Fall25')
    await subRequestsLoad({ url, depends: vi.fn() } as any)
    expect(mockAdminDb.collection).toHaveBeenCalledWith(
      'semesters/Fall25/subRequests',
    )
  })

  it('falls back to the current semester when ?semester= is unknown', async () => {
    const url = new URL('http://localhost/?semester=NotASemester')
    await subRequestsLoad({ url, depends: vi.fn() } as any)
    expect(mockAdminDb.collection).toHaveBeenCalledWith(
      `semesters/${currentSemester}/subRequests`,
    )
  })

  it('throws a 500 when the database query fails', async () => {
    await withRejectedCollectionGet(async () => {
      const url = new URL('http://localhost/?filter=Scratch')
      await expect(
        subRequestsLoad({ url, depends: vi.fn() } as any),
      ).rejects.toEqual(
        expect.objectContaining({ status: 500, __isSvelteKitError: true }),
      )
    })
  })

  it('throws a 500 when the local fallback search fails', async () => {
    await withRejectedCollectionGet(async () => {
      const url = new URL('http://localhost/?query=test')
      await expect(
        subRequestsLoad({ url, depends: vi.fn() } as any),
      ).rejects.toEqual(
        expect.objectContaining({ status: 500, __isSvelteKitError: true }),
      )
    })
  })
})

describe('announcements route', () => {
  it('loads announcements', async () => {
    const url = new URL('http://localhost/')
    const res = await announcementsLoad({ url, depends: vi.fn() } as any)
    expect(res).toHaveProperty('announcements')
  })

  it('throws a 500 when the database query fails', async () => {
    await withRejectedCollectionGet(async () => {
      const url = new URL('http://localhost/')
      await expect(
        announcementsLoad({ url, depends: vi.fn() } as any),
      ).rejects.toEqual(
        expect.objectContaining({ status: 500, __isSvelteKitError: true }),
      )
    })
  })
})

describe('tokens route', () => {
  // The collection mock's default docs are classes; a token page needs
  // token-shaped ones (createdAt above all, which the query orders by).
  const tokenDocs = {
    docs: [
      {
        id: 'tok-1',
        data: () => ({
          role: 'reviewer',
          consumable: false,
          consumers: [],
          expires: { toDate: () => new Date('2099-01-01') },
          createdAt: { toDate: () => new Date('2026-11-01') },
          createdBy: 'admin-1',
          purpose: 'Reviewer access for fall interviews',
          revokedAt: null,
          revokedBy: null,
        }),
      },
    ],
  }
  beforeEach(() => {
    mockCollection.get.mockResolvedValueOnce(tokenDocs)
  })

  it('loads tokens for admin user, active by default', async () => {
    const res = await tokensLoad({
      depends: vi.fn(),
      locals: { user: { role: 'admin' } },
      url: new URL('http://localhost/'),
    } as any)
    expect(res.tokens).toHaveLength(1)
    expect(res.status).toBe('active')
  })

  it('passes ?filter=all through as the status', async () => {
    const res = await tokensLoad({
      depends: vi.fn(),
      locals: { user: { role: 'admin' } },
      url: new URL('http://localhost/?filter=all'),
    } as any)
    expect(res.status).toBe('all')
  })

  it('handles invalid or empty limit and page query parameters gracefully', async () => {
    const res = await tokensLoad({
      depends: vi.fn(),
      locals: { user: { role: 'admin' } },
      url: new URL('http://localhost/?page=&limit='),
    } as any)
    expect(res).toHaveProperty('tokens')
    expect(res.page).toBe(1)
    expect(res.limit).toBe(25)
  })

  it('throws error for non-admin user', async () => {
    await expect(
      tokensLoad({
        depends: vi.fn(),
        locals: { user: { role: 'instructor' } },
        url: new URL('http://localhost/'),
      } as any),
    ).rejects.toEqual(expect.objectContaining({ __isSvelteKitError: true }))
  })

  it('throws a 500 when the database query fails', async () => {
    await withRejectedCollectionGet(async () => {
      await expect(
        tokensLoad({
          depends: vi.fn(),
          locals: { user: { role: 'admin' } },
          url: new URL('http://localhost/'),
        } as any),
      ).rejects.toEqual(
        expect.objectContaining({ status: 500, __isSvelteKitError: true }),
      )
    })
  })
})

describe('signup load and actions', () => {
  it('signup load redirects to signin if no token', async () => {
    const url = new URL('http://localhost/')
    await expect(signupLoad({ url } as any)).rejects.toEqual(
      expect.objectContaining({ __isSvelteKitRedirect: true }),
    )
  })

  it('signup load returns token if token is valid', async () => {
    const url = new URL('http://localhost/?token=token123')
    const res = await signupLoad({ url } as any)
    expect(res).toEqual({ token: 'token123', tokenError: null })
  })

  // A stale registration link (expired, or already used) has to render the
  // signup page with a user-visible notification, not the generic error
  // boundary a thrown SvelteKit `error()` would produce - see the comment on
  // `load` in +page.server.ts for the production report this covers.
  it('signup load returns a tokenError for a consumed token', async () => {
    ;(verifyToken as Mock).mockRejectedValueOnce('consumed')
    const url = new URL('http://localhost/?token=usedToken')
    const res = await signupLoad({ url } as any)
    expect(res).toEqual({
      token: null,
      tokenError: expect.stringContaining('already consumed'),
    })
  })

  it('signup load returns a tokenError for an expired token', async () => {
    ;(verifyToken as Mock).mockRejectedValueOnce('expired')
    const url = new URL('http://localhost/?token=oldToken')
    const res = await signupLoad({ url } as any)
    expect(res).toEqual({
      token: null,
      tokenError: expect.stringContaining('expired'),
    })
  })

  it('signup load redirects to signin for a fake token', async () => {
    ;(verifyToken as Mock).mockRejectedValueOnce('fake')
    const url = new URL('http://localhost/?token=fakeToken')
    await expect(signupLoad({ url } as any)).rejects.toEqual(
      expect.objectContaining({ __isSvelteKitRedirect: true }),
    )
  })

  it('signup load returns a tokenError for an unrecognized verification failure', async () => {
    ;(verifyToken as Mock).mockRejectedValueOnce('unknown')
    const url = new URL('http://localhost/?token=weirdToken')
    const res = await signupLoad({ url } as any)
    expect(res).toEqual({
      token: null,
      tokenError: 'Something went wrong. Please try again.',
    })
  })

  function mockSignupRequest() {
    const mockFormData = new Map<string, any>([
      ['email', 'test@test.com'],
      ['first-name', 'John'],
      ['last-name', 'Doe'],
      ['password', 'pass123'],
      ['confirm-password', 'pass123'],
      ['token', 'token123'],
    ])
    return {
      formData: vi.fn(async () => ({
        get: (key: string) => mockFormData.get(key),
      })),
    }
  }

  it('signup default action creates user successfully', async () => {
    mockAdminAuth.createUser.mockResolvedValue({ uid: 'newUid123' })

    const res = await signupActions.default({
      request: mockSignupRequest() as any,
    } as any)
    expect(res).toEqual({ success: true })
    expect(mockAdminAuth.setCustomUserClaims).toHaveBeenCalledWith(
      'newUid123',
      { role: 'admin' },
    )
  })

  it('signup records the account against its token, matching portal', async () => {
    mockAdminAuth.createUser.mockResolvedValue({ uid: 'newUid123' })

    await signupActions.default({
      request: mockSignupRequest() as any,
    } as any)

    // The users document and the token's consumption, in one transaction.
    expect(recordNewAccount).toHaveBeenCalledWith({
      uid: 'newUid123',
      token: 'token123',
      firstName: 'John',
      lastName: 'Doe',
    })
  })

  it('signup rolls back and says so when a concurrent signup used the token first', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    mockAdminAuth.createUser.mockResolvedValue({ uid: 'newUid123' })
    mockAdminAuth.deleteUser.mockResolvedValue(undefined)
    ;(recordNewAccount as Mock).mockRejectedValueOnce('consumed')

    const res = await signupActions.default({
      request: mockSignupRequest() as any,
    } as any)

    expect(mockAdminAuth.deleteUser).toHaveBeenCalledWith('newUid123')
    expect(res).toEqual(
      expect.objectContaining({
        data: {
          error:
            'Token already consumed. If this token was meant specifically for your account, immediately contact an admin with this message.',
        },
      }),
    )
    errorSpy.mockRestore()
  })

  it('signup rolls the auth user back when a downstream step fails', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    mockAdminAuth.createUser.mockResolvedValue({ uid: 'newUid123' })
    mockAdminAuth.setCustomUserClaims.mockRejectedValueOnce(
      new Error('claim failed'),
    )
    mockAdminAuth.deleteUser.mockResolvedValue(undefined)

    const res = await signupActions.default({
      request: mockSignupRequest() as any,
    } as any)

    expect(mockAdminAuth.deleteUser).toHaveBeenCalledWith('newUid123')
    expect(res).toEqual(
      expect.objectContaining({
        data: { error: 'Account setup failed. Please try again.' },
      }),
    )
    errorSpy.mockRestore()
  })

  it('signup still succeeds when the verification email fails to send', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    mockAdminAuth.createUser.mockResolvedValue({ uid: 'newUid123' })
    mockAdminAuth.deleteUser.mockClear()
    mockAdminAuth.generateEmailVerificationLink.mockRejectedValueOnce(
      new Error('mail down'),
    )

    const res = await signupActions.default({
      request: mockSignupRequest() as any,
    } as any)

    // A mail hiccup must not destroy an otherwise good account, but the
    // client needs to know the email never went out.
    expect(res).toEqual({ success: true, emailWarning: true })
    expect(mockAdminAuth.deleteUser).not.toHaveBeenCalled()
    errorSpy.mockRestore()
  })

  it('signup default action fails without creating an account when Auth user creation itself fails', async () => {
    mockAdminAuth.createUser.mockRejectedValueOnce({
      message: 'The email address is already in use.',
    })
    mockAdminAuth.deleteUser.mockClear()

    const res = await signupActions.default({
      request: mockSignupRequest() as any,
    } as any)

    expect(res).toEqual(
      expect.objectContaining({
        data: { error: 'The email address is already in use.' },
      }),
    )
    // No account was created, so there's nothing to roll back.
    expect(mockAdminAuth.deleteUser).not.toHaveBeenCalled()
  })

  it('signup default action fails gracefully for a consumed token', async () => {
    ;(verifyToken as Mock).mockRejectedValueOnce('consumed')

    const res = await signupActions.default({
      request: mockSignupRequest() as any,
    } as any)

    expect(res).toEqual(
      expect.objectContaining({
        data: {
          error:
            'Token already consumed. If this token was meant specifically for your account, immediately contact an admin with this message.',
        },
      }),
    )
  })

  it('signup default action fails gracefully for an expired token', async () => {
    ;(verifyToken as Mock).mockRejectedValueOnce('expired')

    const res = await signupActions.default({
      request: mockSignupRequest() as any,
    } as any)

    expect(res).toEqual(
      expect.objectContaining({
        data: {
          error:
            'Token has expired. If you need a new token, contact an admin.',
        },
      }),
    )
  })

  it('signup default action fails gracefully for a fake token', async () => {
    ;(verifyToken as Mock).mockRejectedValueOnce('fake')

    const res = await signupActions.default({
      request: mockSignupRequest() as any,
    } as any)

    expect(res).toEqual(
      expect.objectContaining({
        data: { error: 'Something went wrong. Please try again.' },
      }),
    )
  })

  it('signup default action fails gracefully for an unrecognized verification failure', async () => {
    ;(verifyToken as Mock).mockRejectedValueOnce('unknown')

    const res = await signupActions.default({
      request: mockSignupRequest() as any,
    } as any)

    expect(res).toEqual(
      expect.objectContaining({
        data: { error: 'Something went wrong. Please try again.' },
      }),
    )
  })
})

/**
 * Points adminAuth.getUser at `accounts` (uid -> current email); any other uid
 * names no Auth account. Keyed by uid rather than queued, because a route may
 * resolve several people at once in either order.
 */
function mockAuthUsers(accounts: Record<string, string>) {
  mockAdminAuth.getUser.mockImplementation(async (uid: string) => {
    if (!(uid in accounts)) throw new Error('user-not-found')
    return { uid, email: accounts[uid] }
  })
}

describe('API routes POST endpoints', () => {
  let mockRequest: any

  afterEach(() => {
    // Nothing queued here may reach a later describe block.
    mockAdminAuth.getUser.mockReset()
  })

  beforeEach(() => {
    mockAdminAuth.getUser.mockReset()
    mockRequest = {
      json: vi.fn(),
    }
  })

  it('verifyEmailPOST emails the signed-in caller, even unverified', async () => {
    const res = await verifyEmailPOST({
      locals: {
        user: { email: 'test@test.com', role: 'admin', emailVerified: false },
      },
    } as any)
    expect(res).toBeInstanceOf(Response)
    expect(mockAdminAuth.generateEmailVerificationLink).toHaveBeenCalledWith(
      'test@test.com',
    )
  })

  // The email change goes through the client SDK's verifyBeforeUpdateEmail,
  // which Firebase refuses without a recent sign-in. A server route that
  // issued the same link would accept any live session cookie, so none may.
  it('verifyEmailPOST ignores a body asking for an email change', async () => {
    mockRequest.json.mockResolvedValue({
      type: 'changeEmail',
      newEmail: 'new@test.com',
    })
    await verifyEmailPOST({
      request: mockRequest as any,
      locals: {
        user: { email: 'old@test.com', role: 'admin', emailVerified: true },
      },
    } as any)
    expect(mockAdminAuth.generateEmailVerificationLink).toHaveBeenCalledWith(
      'old@test.com',
    )
    expect(
      mockAdminAuth.generateVerifyAndChangeEmailLink,
    ).not.toHaveBeenCalled()
  })

  it('verifyEmailPOST refuses a signed-out caller', async () => {
    await expect(
      verifyEmailPOST({ locals: { user: null } } as any),
    ).rejects.toMatchObject({ status: 401 })
    expect(mockAdminAuth.generateEmailVerificationLink).not.toHaveBeenCalled()
  })

  it('resetPasswordPOST successfully', async () => {
    mockRequest.json.mockResolvedValue({
      email: 'test@test.com',
    })
    const res = await resetPasswordPOST({
      request: mockRequest as any,
      locals: { user: null },
    } as any)
    expect(res).toBeInstanceOf(Response)
    expect(mockAdminAuth.generatePasswordResetLink).toHaveBeenCalledWith(
      'test@test.com',
    )
  })

  // Firebase's "no user record" error used to reach the caller as a 400, so
  // a signed-out caller could tell which addresses have accounts.
  it.each(['auth/email-not-found', 'auth/user-not-found'])(
    'resetPasswordPOST answers an unknown address (%s) exactly like a known one, sending nothing',
    async (code) => {
      const notFound: any = new Error(
        'There is no user record corresponding to the provided email.',
      )
      notFound.code = code
      mockAdminAuth.generatePasswordResetLink.mockRejectedValueOnce(notFound)
      ;(MailService.send as Mock).mockClear()
      mockRequest.json.mockResolvedValue({
        email: 'nobody@test.com',
      })

      const res: any = await resetPasswordPOST({
        request: mockRequest as any,
        locals: { user: null },
      } as any)

      expect(await res.json()).toEqual({ message: 'Email sent successfully.' })
      expect(res.status).toBe(200)
      expect(MailService.send).not.toHaveBeenCalled()
    },
  )

  it('resetPasswordPOST still reports other Firebase errors', async () => {
    const invalid: any = new Error('The email address is improperly formatted.')
    invalid.code = 'auth/invalid-email'
    mockAdminAuth.generatePasswordResetLink.mockRejectedValueOnce(invalid)
    mockRequest.json.mockResolvedValue({
      email: 'someone@test.com',
    })

    await expect(
      resetPasswordPOST({
        request: mockRequest as any,
        locals: { user: null },
      } as any),
    ).rejects.toEqual(
      expect.objectContaining({
        status: 400,
        message: 'The email address is improperly formatted.',
      }),
    )
  })

  it('resetPasswordPOST ignores a signed-in caller-supplied email and uses their own', async () => {
    // A signed-in caller can only reset their own password - otherwise a
    // logged-in attacker could target any other account by supplying its
    // email here, the same hole verifyEmail doesn't have because it reads
    // the email off the session rather than the request body.
    mockRequest.json.mockResolvedValue({
      email: 'victim@test.com',
    })
    const res = await resetPasswordPOST({
      request: mockRequest as any,
      locals: {
        user: {
          email: 'attacker@test.com',
          role: 'student',
          emailVerified: true,
        },
      },
    } as any)
    expect(res).toBeInstanceOf(Response)
    expect(mockAdminAuth.generatePasswordResetLink).toHaveBeenCalledWith(
      'attacker@test.com',
    )
  })

  // Phase 4 of the uid migration: every recipient is resolved from a uid and
  // an address in the payload is never used, so a pre-migration payload that
  // carries only addresses is refused outright.
  it('remindInstructorPOST rejects a legacy payload with an address but no instructorUid', async () => {
    mockRequest.json.mockResolvedValue({
      name: 'Instructor',
      email: 'inst@test.com',
      class: 'Math',
      classTime: 'Monday at 2:00 PM',
      otherInstructorUids: [],
    })
    await expect(
      remindInstructorPOST({
        request: mockRequest as any,
        locals: {
          user: { email: 'admin@test.com', role: 'admin', emailVerified: true },
        },
      } as any),
    ).rejects.toMatchObject({ status: 400 })
    expect(MailService.send).not.toHaveBeenCalled()
  })

  it('remindInstructorPOST resolves primary instructor email via instructorUid', async () => {
    mockAdminAuth.getUser.mockResolvedValueOnce({
      uid: 'inst-uid-1',
      email: 'resolved-inst@test.com',
    })
    mockRequest.json.mockResolvedValue({
      name: 'Instructor',
      instructorUid: 'inst-uid-1',
      class: 'Math',
      classTime: 'Monday at 2:00 PM',
      otherInstructorUids: [],
    })
    const res = await remindInstructorPOST({
      request: mockRequest as any,
      locals: {
        user: { email: 'admin@test.com', role: 'admin', emailVerified: true },
      },
    } as any)
    expect(res).toBeInstanceOf(Response)
    expect(mockAdminAuth.getUser).toHaveBeenCalledWith('inst-uid-1')
    expect(MailService.send).toHaveBeenCalledWith(
      expect.objectContaining({ to: ['resolved-inst@test.com'] }),
    )
  })

  it('remindStudentsPOST successfully', async () => {
    mockAuthUsers({ 'parent-uid': 'parent-current@test.com' })
    mockRequest.json.mockResolvedValue({
      name: 'Student',
      // A stale address the route must ignore, beside the registration it
      // actually uses.
      email: 'stale@test.com',
      registrationId: 'parent-uid-1',
      instructorName: 'Instructor',
      instructorEmail: 'inst@test.com',
      otherInstructorUids: [],
      class: 'Math',
      classTime: 'Monday at 2:00 PM',
    })
    const res = await remindStudentsPOST({
      request: mockRequest as any,
      locals: {
        user: { email: 'admin@test.com', role: 'admin', emailVerified: true },
      },
    } as any)
    expect(res).toBeInstanceOf(Response)
    expect(MailService.send).toHaveBeenCalledWith(
      expect.objectContaining({ to: ['parent-current@test.com'] }),
    )
  })

  it('remindInstructorPOST resolves otherInstructorUids to current emails, dropping a uid with no account', async () => {
    mockAdminAuth.getUser.mockResolvedValueOnce({
      uid: 'inst-uid-1',
      email: 'inst@test.com',
    })
    mockAdminAuth.getUsers.mockResolvedValueOnce({
      users: [{ uid: 'cohost-uid', email: 'cohost@test.com' }],
    })
    mockRequest.json.mockResolvedValue({
      name: 'Instructor',
      instructorUid: 'inst-uid-1',
      class: 'Math',
      classTime: 'Monday at 2:00 PM',
      otherInstructorUids: ['cohost-uid', 'deleted-uid'],
    })
    const res = await remindInstructorPOST({
      request: mockRequest as any,
      locals: {
        user: { email: 'admin@test.com', role: 'admin', emailVerified: true },
      },
    } as any)
    expect(res).toBeInstanceOf(Response)
    expect(mockAdminAuth.getUsers).toHaveBeenCalledWith([
      { uid: 'cohost-uid' },
      { uid: 'deleted-uid' },
    ])
    expect(MailService.send).toHaveBeenCalledWith(
      expect.objectContaining({ cc: ['cohost@test.com'] }),
    )
  })
})

describe('api/resolveEmails', () => {
  let mockRequest: any

  const adminLocals = {
    user: {
      uid: 'admin-uid',
      email: 'admin@test.com',
      role: 'admin',
      emailVerified: true,
    },
  }
  const lookup = (overrides: Record<string, unknown> = {}) => ({
    intent: 'classInstructors',
    uids: ['owner-uid'],
    context: { classId: 'class-1' },
    ...overrides,
  })
  const post = (locals: any = adminLocals) =>
    resolveEmailsPOST({ request: mockRequest, locals } as any)

  /** Serves `data` as the current semester's class-1; every other doc is missing. */
  function mockClass1(data: Record<string, unknown> | undefined) {
    mockAdminDb.doc.mockImplementation((path: string) => {
      const found = data !== undefined && path.endsWith('/classes/class-1')
      return {
        get: async () => ({
          exists: found,
          data: () => (found ? data : undefined),
        }),
      }
    })
  }

  beforeEach(() => {
    mockRequest = { json: vi.fn() }
    mockClass1({
      instructorUid: 'owner-uid',
      otherInstructorUids: ['cohost-uid'],
    })
  })

  afterEach(() => {
    mockAdminDb.doc.mockImplementation((id: string) => mockDoc(id))
  })

  it.each(['admin', 'reviewer'])(
    "returns a class's instructors' current addresses to a %s",
    async (role) => {
      mockRequest.json.mockResolvedValue(
        lookup({ uids: ['owner-uid', 'cohost-uid'] }),
      )
      mockAdminAuth.getUsers.mockResolvedValueOnce({
        users: [{ uid: 'owner-uid', email: 'owner@gbstem.org' }],
      })

      const res: any = await post({ user: { ...adminLocals.user, role } })

      expect(await res.json()).toEqual({
        emails: { 'owner-uid': 'owner@gbstem.org', 'cohost-uid': null },
      })
    },
  )

  it.each([
    [
      'a uid that is not one of the class instructors',
      lookup({ uids: ['owner-uid', 'someone-else'] }),
      undefined,
      adminLocals,
    ],
    ['a class that does not exist', lookup(), null, adminLocals],
    [
      'an applicant',
      lookup(),
      undefined,
      { user: { ...adminLocals.user, role: 'applicant' } },
    ],
  ])('refuses %s', async (_label, body, classData, locals) => {
    if (classData === null) mockClass1(undefined)
    mockRequest.json.mockResolvedValue(body)

    await expect(post(locals)).rejects.toMatchObject({
      status: 403,
      message: EMAIL_LOOKUP_REFUSED,
    })
    expect(mockAdminAuth.getUsers).not.toHaveBeenCalled()
  })

  it('requires a signed-in caller', async () => {
    mockRequest.json.mockResolvedValue(lookup())

    await expect(post({ user: null })).rejects.toMatchObject({ status: 401 })
  })

  describe('applicants and registrationParents', () => {
    /** Serves the listed document paths through getAll; others are missing. */
    function mockExistingDocs(paths: string[]) {
      mockAdminDb.doc.mockImplementation((path: string) => ({ path }))
      mockAdminDb.getAll.mockImplementation(
        async (...refs: { path: string }[]) =>
          refs.map((ref) => ({
            id: ref.path.split('/').pop(),
            exists: paths.includes(ref.path),
          })),
      )
    }

    beforeEach(() => {
      mockAdminAuth.getUsers.mockImplementation(
        async (ids: { uid: string }[]) => ({
          users: ids.map(({ uid }) => ({ uid, email: `${uid}@current.test` })),
        }),
      )
    })

    it("returns an application's applicant, whose uid is its id", async () => {
      mockExistingDocs([`semesters/${currentSemester}/applications/app-uid`])
      mockRequest.json.mockResolvedValue({
        intent: 'applicants',
        uids: ['app-uid'],
        context: { applicationIds: ['app-uid'] },
      })

      const res: any = await post()

      expect(await res.json()).toEqual({
        emails: { 'app-uid': 'app-uid@current.test' },
      })
    })

    it('returns the parent account behind each registration', async () => {
      mockExistingDocs([
        `semesters/${currentSemester}/registrations/parent-uid-1`,
        `semesters/${currentSemester}/registrations/parent-uid-2`,
      ])
      mockRequest.json.mockResolvedValue({
        intent: 'registrationParents',
        uids: ['parent-uid'],
        context: { registrationIds: ['parent-uid-1', 'parent-uid-2'] },
      })

      const res: any = await post()

      expect(await res.json()).toEqual({
        emails: { 'parent-uid': 'parent-uid@current.test' },
      })
    })

    // Admin can browse a past semester, and the context says which.
    it('looks in the semester the context names', async () => {
      mockExistingDocs(['semesters/Spring26/registrations/parent-uid-1'])
      mockRequest.json.mockResolvedValue({
        intent: 'registrationParents',
        uids: ['parent-uid'],
        context: { registrationIds: ['parent-uid-1'], semesterId: 'Spring26' },
      })

      const res: any = await post()

      expect((await res.json()).emails['parent-uid']).toBe(
        'parent-uid@current.test',
      )
    })

    it.each([
      [
        'a uid that is not the parent of any named registration',
        {
          intent: 'registrationParents',
          uids: ['someone-else'],
          context: { registrationIds: ['parent-uid-1'] },
        },
      ],
      [
        'a registration that does not exist',
        {
          intent: 'registrationParents',
          uids: ['ghost-uid'],
          context: { registrationIds: ['ghost-uid-1'] },
        },
      ],
      [
        'an application that does not exist',
        {
          intent: 'applicants',
          uids: ['ghost-uid'],
          context: { applicationIds: ['ghost-uid'] },
        },
      ],
    ])('refuses %s', async (_label, body) => {
      mockExistingDocs([
        `semesters/${currentSemester}/registrations/parent-uid-1`,
      ])
      mockRequest.json.mockResolvedValue(body)

      await expect(post()).rejects.toMatchObject({
        status: 403,
        message: EMAIL_LOOKUP_REFUSED,
      })
      expect(mockAdminAuth.getUsers).not.toHaveBeenCalled()
    })
  })

  it.each([
    ['an unknown intent', lookup({ intent: 'everyAddress' })],
    ['no uids', lookup({ uids: [] })],
    ['a uid longer than Auth allows', lookup({ uids: ['x'.repeat(129)] })],
  ])('rejects %s at validation', async (_label, body) => {
    mockRequest.json.mockResolvedValue(body)

    await expect(post()).rejects.toMatchObject({ status: 400 })
    expect(mockAdminAuth.getUsers).not.toHaveBeenCalled()
  })
})

describe('hooks.server.ts handle', () => {
  const resolved = { headers: { set: vi.fn() } }
  let event: any
  let resolve: any

  beforeEach(() => {
    event = {
      cookies: {
        get: vi.fn(),
      },
      locals: {},
    }
    resolve = vi.fn(async () => resolved)
  })

  it('resolves handle successfully for admin', async () => {
    event.cookies.get.mockReturnValue('sessionCookie123')
    mockAdminAuth.verifySessionCookie.mockResolvedValue({ uid: 'uid123' })
    mockAdminAuth.getUser.mockResolvedValue({
      uid: 'uid123',
      email: 'admin@test.com',
      emailVerified: true,
      customClaims: { role: 'admin' },
    })

    const res = await handle({ event, resolve } as any)
    expect(res).toBe(resolved)
    expect(event.locals.user).toEqual({
      uid: 'uid123',
      email: 'admin@test.com',
      emailVerified: true,
      role: 'admin',
    })
  })

  it('redirects user if role is instructor', async () => {
    event.cookies.get.mockReturnValue('sessionCookie123')
    mockAdminAuth.verifySessionCookie.mockResolvedValue({ uid: 'uid123' })
    mockAdminAuth.getUser.mockResolvedValue({
      uid: 'uid123',
      email: 'inst@test.com',
      emailVerified: true,
      customClaims: { role: 'instructor' },
    })

    await expect(handle({ event, resolve } as any)).rejects.toEqual(
      expect.objectContaining({
        __isSvelteKitRedirect: true,
        location: 'https://portal.gbstem.org',
      }),
    )
  })

  it('sets user to null on verification error', async () => {
    event.cookies.get.mockReturnValue('sessionCookie123')
    mockAdminAuth.verifySessionCookie.mockRejectedValue(
      new Error('verification failed'),
    )

    const res = await handle({ event, resolve } as any)
    expect(res).toBe(resolved)
    expect(event.locals.user).toBeNull()
  })
})

describe('api/auth', () => {
  let mockCookies: any
  let mockRequest: any

  beforeEach(() => {
    mockCookies = {
      set: vi.fn(),
      delete: vi.fn(),
    }
    mockRequest = {
      json: vi.fn(),
    }
  })

  it('POST authenticates user and sets session cookie', async () => {
    mockRequest.json.mockResolvedValue({ idToken: 'idToken123' })
    mockAdminAuth.verifyIdToken.mockResolvedValue({
      uid: 'uid123',
      auth_time: new Date().getTime() / 1000 - 10,
    })
    mockAdminAuth.getUser.mockResolvedValue({
      uid: 'uid123',
      customClaims: { role: 'admin' },
    })
    mockAdminAuth.createSessionCookie.mockResolvedValue('sessionCookieVal')

    const res = await authPOST({
      request: mockRequest,
      cookies: mockCookies,
    } as any)
    expect(mockCookies.set).toHaveBeenCalledWith(
      '__session',
      'sessionCookieVal',
      // cookies.set()'s option is maxAge in *seconds*, not expiresIn in ms -
      // passing expiresIn silently did nothing, so the cookie was never
      // persisted for the intended 7 days.
      {
        maxAge: 60 * 60 * 24 * 7,
        httpOnly: true,
        secure: true,
        path: '/',
      },
    )
    expect(res).toBeInstanceOf(Response)
  })

  it('POST throws 403 if user is a student', async () => {
    mockRequest.json.mockResolvedValue({ idToken: 'idToken123' })
    mockAdminAuth.verifyIdToken.mockResolvedValue({
      uid: 'uid123',
      auth_time: new Date().getTime() / 1000 - 10,
    })
    mockAdminAuth.getUser.mockResolvedValue({
      uid: 'uid123',
      customClaims: { role: 'student' },
    })

    await expect(
      authPOST({ request: mockRequest, cookies: mockCookies } as any),
    ).rejects.toEqual(
      expect.objectContaining({
        status: 403,
        message:
          'Unauthorized: You do not have permission to access the admin site.',
      }),
    )
  })

  it('POST throws 403 if user is an instructor', async () => {
    mockRequest.json.mockResolvedValue({ idToken: 'idToken123' })
    mockAdminAuth.verifyIdToken.mockResolvedValue({
      uid: 'uid123',
      auth_time: new Date().getTime() / 1000 - 10,
    })
    mockAdminAuth.getUser.mockResolvedValue({
      uid: 'uid123',
      customClaims: { role: 'instructor' },
    })

    await expect(
      authPOST({ request: mockRequest, cookies: mockCookies } as any),
    ).rejects.toEqual(
      expect.objectContaining({
        status: 403,
        message:
          'Unauthorized: You do not have permission to access the admin site.',
      }),
    )
  })

  it('POST throws 403 if user has no role claim', async () => {
    mockRequest.json.mockResolvedValue({ idToken: 'idToken123' })
    mockAdminAuth.verifyIdToken.mockResolvedValue({
      uid: 'uid123',
      auth_time: new Date().getTime() / 1000 - 10,
    })
    mockAdminAuth.getUser.mockResolvedValue({
      uid: 'uid123',
      customClaims: {},
    })

    await expect(
      authPOST({ request: mockRequest, cookies: mockCookies } as any),
    ).rejects.toEqual(
      expect.objectContaining({
        status: 403,
        message:
          'Unauthorized: You do not have permission to access the admin site.',
      }),
    )
  })

  it('POST throws error if sign in is not recent', async () => {
    mockRequest.json.mockResolvedValue({ idToken: 'idToken123' })
    mockAdminAuth.verifyIdToken.mockResolvedValue({
      uid: 'uid123',
      auth_time: new Date().getTime() / 1000 - 1000,
    })
    mockAdminAuth.getUser.mockResolvedValue({
      uid: 'uid123',
      customClaims: { role: 'admin' },
    })

    await expect(
      authPOST({ request: mockRequest, cookies: mockCookies } as any),
    ).rejects.toEqual(expect.objectContaining({ __isSvelteKitError: true }))
  })

  it('DELETE logs out user and deletes cookie', async () => {
    const res = await authDELETE({ cookies: mockCookies } as any)
    expect(mockCookies.delete).toHaveBeenCalledWith(
      '__session',
      expect.any(Object),
    )
    expect(res).toBeInstanceOf(Response)
  })
})
