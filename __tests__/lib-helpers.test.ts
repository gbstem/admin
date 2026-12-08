import {
  describe,
  it,
  expect,
  beforeEach,
  afterEach,
  beforeAll,
  afterAll,
  vi,
  type Mock,
} from 'vitest'

// Mock Svelte Stores. vi.hoisted because the svelte/store mock below, which
// Vitest moves above every import, pushes into this list.
const readableResets = vi.hoisted(() => [] as Array<() => void>)

vi.mock('svelte/store', () => {
  const get = (store: any) => {
    let value: any
    store.subscribe((v: any) => {
      value = v
    })()
    return value
  }
  const writable = (initialValue: any) => {
    let currentValue = initialValue
    const subscribers = new Set<any>()
    const subscribe = (fn: any) => {
      subscribers.add(fn)
      fn(currentValue)
      return () => {
        subscribers.delete(fn)
      }
    }
    const set = (newValue: any) => {
      currentValue = newValue
      subscribers.forEach((fn) => fn(currentValue))
    }
    const update = (fn: any) => {
      set(fn(currentValue))
    }
    return { subscribe, set, update }
  }
  const readable = (initialValue: any, start: any) => {
    let currentValue = initialValue
    const subscribers = new Set<any>()
    let stop: any = null
    const subscribe = (fn: any) => {
      subscribers.add(fn)
      fn(currentValue)
      if (subscribers.size === 1 && start) {
        stop = start((newValue: any) => {
          currentValue = newValue
          subscribers.forEach((f) => f(currentValue))
        })
      }
      return () => {
        subscribers.delete(fn)
        if (subscribers.size === 0 && stop) {
          stop()
        }
      }
    }
    readableResets.push(() => {
      currentValue = initialValue
    })
    return { subscribe }
  }
  return { get, writable, readable }
})

// Mock firebase/app
vi.mock('firebase/app', () => ({
  initializeApp: vi.fn(),
  getApps: vi.fn(() => []),
}))

// Mock firebase/auth
let authStateChangedCallback: any = null
const mockAuth = vi.hoisted(() => ({
  currentUser: null,
}))
vi.mock('firebase/auth', () => ({
  initializeAuth: vi.fn(() => mockAuth),
  onAuthStateChanged: vi.fn((_authObj: any, callback: any) => {
    authStateChangedCallback = callback
    return vi.fn() // unsubscribe
  }),
}))

// Mock firebase/firestore
vi.mock('firebase/firestore', () => {
  class MockTimestamp {
    constructor(
      public seconds: number,
      public nanoseconds: number,
    ) {}
    static now() {
      return new MockTimestamp(Date.now() / 1000, 0)
    }
    toDate() {
      return new Date(this.seconds * 1000)
    }
  }
  return {
    getFirestore: vi.fn(),
    doc: vi.fn(),
    getDoc: vi.fn(),
    getDocs: vi.fn(),
    collection: vi.fn(),
    setDoc: vi.fn(),
    updateDoc: vi.fn(),
    arrayUnion: vi.fn((...val: any[]) => val),
    Timestamp: MockTimestamp,
  }
})

// Mock firebase-admin. vi.hoisted because the factories below use these
// while the module under test is first imported.
const { mockAdminAuth, mockAdminDb } = vi.hoisted(() => ({
  mockAdminAuth: {
    verifyIdToken: vi.fn(),
    createSessionCookie: vi.fn(),
    verifySessionCookie: vi.fn(),
    getUser: vi.fn(),
    setCustomUserClaims: vi.fn(),
  },
  mockAdminDb: {
    collection: vi.fn(),
  },
}))
vi.mock('firebase-admin', () => ({
  initializeApp: vi.fn(),
  credential: {
    cert: vi.fn(),
  },
}))

vi.mock('firebase-admin/auth', () => ({
  getAuth: vi.fn(() => mockAdminAuth),
}))

vi.mock('firebase-admin/firestore', () => ({
  DocumentReference: class {},
  Query: class {},
  CollectionReference: class {},
  getFirestore: vi.fn(() => mockAdminDb),
}))

// Mock lodash-es
vi.mock('lodash-es', () => ({
  capitalize: (str: string) => str.charAt(0).toUpperCase() + str.slice(1),
  lowerCase: (str: string) => str.replace(/[-_]/g, ' ').toLowerCase(),
}))

// Mock #lib/stores
vi.mock('#lib/stores.js', () => ({
  alert: {
    trigger: vi.fn(),
  },
}))

import { user } from '../src/lib/client/firebase'
import { verifyToken } from '../src/lib/server/firebase'
import { SubRequestStatus } from '../src/lib/data/helpers/SubRequestStatus'
import sendClassReminder from '../src/lib/data/helpers/sendClassReminders'
import { alert } from '#lib/stores.js'

// Import email templates to cover
import { acceptEmailTemplate } from '../src/lib/data/emailTemplates/acceptEmailTemplate'
import { classReminderEmailTemplate } from '../src/lib/data/emailTemplates/classReminderEmailTemplate'
import { inPersonClassEnrolledEmailTemplate } from '../src/lib/data/emailTemplates/inPersonClassEnrolledEmailTemplate'
import { interviewScheduledEmailTemplate } from '../src/lib/data/emailTemplates/interviewScheduledEmailTemplate'
import { onlineClassEnrolledEmailTemplate } from '../src/lib/data/emailTemplates/onlineClassEnrolledEmailTemplate'
import { rejectionEmailTemplate } from '../src/lib/data/emailTemplates/rejectionEmailTemplate'
import { scheduleInterviewEmailTemplate } from '../src/lib/data/emailTemplates/scheduleInterviewEmailTemplate'
import { subEmailTemplate } from '../src/lib/data/emailTemplates/subEmailTemplate'
import { teachingReminderEmailTemplate } from '../src/lib/data/emailTemplates/teachingReminderEmailTemplate'
import { waitlistEmailTemplate } from '../src/lib/data/emailTemplates/waitlistEmailTemplate'

// Set globals for types to prevent ReferenceErrors from default exports of TypeScript types
;(global as any).ClassData = {}
;(global as any).Student = {}

// Import types just to execute the files
import '../src/lib/data/types/ClassData'
import '../src/lib/data/types/ClassStatus'
import '../src/lib/data/types/Student'

// Import collections
import '../src/lib/data/collections'
import { currentSemester } from '../src/lib/data/collections'
import courses from '../src/lib/data/courses.json'
import {
  coursesJson,
  csCoursesJson,
  engineeringCoursesJson,
  mathCoursesJson,
  scienceCoursesJson,
} from '../src/lib/data/index'

describe('data/index', () => {
  // These used to mock `Date` to October and March to exercise a wall-clock
  // switch. The catalog now follows `currentSemester` instead, so the clock
  // proves nothing - what matters is that the offered slice matches the
  // semester every collection path is already scoped to.
  it('offers the half of the catalog matching currentSemester', () => {
    const expected = currentSemester.startsWith('Fall') ? 'fall' : 'spring'
    expect(coursesJson.length).toBeGreaterThan(0)
    expect(coursesJson.every((course) => course.semester === expected)).toBe(
      true,
    )
  })

  it('offers the same courses in both halves of the year', () => {
    // Every course runs in both semesters - a fall `a`/`A` and a spring
    // `b`/`B` - so a course present in one half and not the other means an
    // entry was added to the catalog without its counterpart.
    const fall = courses.filter((c) => c.semester === 'fall')
    const spring = courses.filter((c) => c.semester === 'spring')
    expect(fall.length).toBe(spring.length)
    expect(coursesJson.length).toBe(fall.length)
  })

  it('names each offered course exactly once', () => {
    // The name is what lands on a class document and what portal looks a
    // curriculum link up by; two courses sharing one within a semester would
    // make that lookup ambiguous.
    const names = coursesJson.map((course) => course.name)
    expect(new Set(names).size).toBe(names.length)
  })

  it('gives every course a unique curriculum id', () => {
    const ids = courses.map((course) => course.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('files every course under one of the four tracks', () => {
    const tracks = ['cs', 'math', 'engineering', 'science']
    expect(courses.filter((c) => !tracks.includes(c.track))).toEqual([])
  })

  it('puts every offered course in exactly one track dropdown', () => {
    // The four filtered lists back the registration form's four selects, each
    // with a sentinel "not interested" entry ahead of the real courses.
    const lists = [
      csCoursesJson,
      mathCoursesJson,
      engineeringCoursesJson,
      scienceCoursesJson,
    ]
    const listed = lists.flatMap((list) => list.slice(1))
    expect(listed.length).toBe(coursesJson.length)
    lists.forEach((list) => expect(list[0].name).toMatch(/not interested/))
  })
})

describe('SubRequestStatus', () => {
  it('has expected values', () => {
    expect(SubRequestStatus.SubstituteNeeded).toBe('SubstituteNeeded')
  })
})

describe('sendClassReminders', () => {
  let originalConfirm: any
  let originalFetch: any

  beforeAll(() => {
    originalConfirm = global.confirm
    originalFetch = global.fetch
  })

  afterAll(() => {
    global.confirm = originalConfirm
    global.fetch = originalFetch
  })

  beforeEach(() => {
    global.confirm = vi.fn()
    global.fetch = vi.fn()
  })

  it('does nothing if confirm is cancelled', () => {
    ;(global.confirm as Mock).mockReturnValue(false)

    sendClassReminder({
      instructorName: 'test instructor',
      instructorUid: 'inst-uid',
      otherInstructorUids: [],
      className: 'Math',
      nextMeetingTime: 'Monday at 2:00 PM',
    })

    expect(global.confirm).toHaveBeenCalled()
    expect(global.fetch).not.toHaveBeenCalled()
  })

  it('triggers error alert if nextMeetingTime is No Upcoming Classes', () => {
    ;(global.confirm as Mock).mockReturnValue(true)

    sendClassReminder({
      instructorName: 'test instructor',
      instructorUid: 'inst-uid',
      otherInstructorUids: [],
      className: 'Math',
      nextMeetingTime: 'No Upcoming Classes',
    })

    expect(alert.trigger).toHaveBeenCalledWith(
      'error',
      'No upcoming classes found!',
    )
  })

  it('sends instructor reminder successfully', async () => {
    ;(global.confirm as Mock).mockReturnValue(true)
    ;(global.fetch as Mock).mockResolvedValue({
      ok: true,
      json: async () => ({}),
    })

    sendClassReminder({
      instructorName: 'test instructor',
      instructorUid: 'inst-uid',
      otherInstructorUids: [],
      className: 'Math',
      nextMeetingTime: 'Monday at 2:00 PM',
    })

    expect(global.confirm).toHaveBeenCalled()
    expect(global.fetch).toHaveBeenCalledWith(
      '/api/remindInstructor',
      expect.any(Object),
    )
    // The instructor is named by uid alone; the server resolves the address.
    const [, init] = (global.fetch as Mock).mock.calls[0]
    const body = JSON.parse(init.body)
    expect(body.instructorUid).toBe('inst-uid')
    expect(body).not.toHaveProperty('email')

    await new Promise(process.nextTick)
    expect(alert.trigger).toHaveBeenCalledWith(
      'success',
      'A reminder email was sent!',
    )
  })

  it('sends instructor reminder failed', async () => {
    ;(global.confirm as Mock).mockReturnValue(true)
    ;(global.fetch as Mock).mockResolvedValue({
      ok: false,
      json: async () => ({ message: 'Some error' }),
    })

    sendClassReminder({
      instructorName: 'test instructor',
      instructorUid: 'inst-uid',
      otherInstructorUids: [],
      className: 'Math',
      nextMeetingTime: 'Monday at 2:00 PM',
    })

    await new Promise(process.nextTick)
    expect(alert.trigger).toHaveBeenCalledWith('error', 'Some error')
  })

  it('sends to all students if no studentName/studentId specified in opts but studentList exists', async () => {
    ;(global.confirm as Mock).mockReturnValue(true)
    ;(global.fetch as Mock).mockResolvedValue({
      ok: true,
      json: async () => ({}),
    })

    sendClassReminder({
      studentList: [
        { id: 'john-parent-1', name: 'john doe', email: 'john@test.com' },
        { id: 'jane-parent-1', name: 'jane smith', email: 'jane@test.com' },
      ] as any,
      instructorName: 'test instructor',
      instructorUid: 'inst-uid',
      otherInstructorUids: [],
      className: 'Math',
      nextMeetingTime: 'Monday at 2:00 PM',
    })

    expect(global.confirm).toHaveBeenCalledWith(
      'Send class reminder to all students?',
    )
    expect(global.fetch).toHaveBeenCalledTimes(2)
    // Each reminder names its registration; the server mails the parent
    // account behind it at that account's current address.
    const bodies = (global.fetch as Mock).mock.calls.map(([, init]) =>
      JSON.parse(init.body),
    )
    expect(bodies.map((body) => body.registrationId)).toEqual([
      'john-parent-1',
      'jane-parent-1',
    ])
    expect(bodies[0]).not.toHaveProperty('email')

    await new Promise(process.nextTick)
    expect(alert.trigger).toHaveBeenCalledWith(
      'success',
      'Reminder emails were sent!',
    )
  })

  it('sends to all students triggers error when fetch fails', async () => {
    ;(global.confirm as Mock).mockReturnValue(true)
    ;(global.fetch as Mock).mockResolvedValue({
      ok: false,
      json: async () => ({ message: 'Failed student' }),
    })

    sendClassReminder({
      studentList: [
        { id: 'john-parent-1', name: 'john doe', email: 'john@test.com' },
      ] as any,
      instructorName: 'test instructor',
      instructorUid: 'inst-uid',
      otherInstructorUids: [],
      className: 'Math',
      nextMeetingTime: 'Monday at 2:00 PM',
    })

    await new Promise(process.nextTick)
    expect(alert.trigger).toHaveBeenCalledWith('error', 'Failed student')
  })

  it('sends to single student if studentName and studentId are specified', async () => {
    ;(global.confirm as Mock).mockReturnValue(true)
    ;(global.fetch as Mock).mockResolvedValue({
      ok: true,
      json: async () => ({}),
    })

    sendClassReminder({
      studentList: [
        { id: 'john-parent-1', name: 'john doe', email: 'john@test.com' },
      ] as any,
      studentName: 'john doe',
      studentId: 'john-parent-1',
      instructorName: 'test instructor',
      instructorUid: 'inst-uid',
      otherInstructorUids: [],
      className: 'Math',
      nextMeetingTime: 'Monday at 2:00 PM',
    })

    expect(global.confirm).toHaveBeenCalledWith(
      'Send class reminder to student john doe?',
    )

    await new Promise(process.nextTick)
    expect(alert.trigger).toHaveBeenCalledWith(
      'success',
      'Reminder email was sent to john doe!',
    )
  })

  it('sends to single student triggers error when fetch fails', async () => {
    ;(global.confirm as Mock).mockReturnValue(true)
    ;(global.fetch as Mock).mockResolvedValue({
      ok: false,
      json: async () => ({ message: 'Failed single' }),
    })

    sendClassReminder({
      studentList: [
        { id: 'john-parent-1', name: 'john doe', email: 'john@test.com' },
      ] as any,
      studentName: 'john doe',
      studentId: 'john-parent-1',
      instructorName: 'test instructor',
      instructorUid: 'inst-uid',
      otherInstructorUids: [],
      className: 'Math',
      nextMeetingTime: 'Monday at 2:00 PM',
    })

    await new Promise(process.nextTick)
    expect(alert.trigger).toHaveBeenCalledWith('error', 'Failed single')
  })
})

describe('client firebase store', () => {
  let storeSet: any
  let originalLocalStorage: any

  beforeAll(() => {
    originalLocalStorage = global.localStorage
    const storageMock: any = {}
    Object.defineProperty(global, 'localStorage', {
      value: {
        getItem: (key: string) => storageMock[key] || null,
        setItem: (key: string, val: string) => {
          storageMock[key] = val
        },
        clear: () => {
          for (const key in storageMock) {
            delete storageMock[key]
          }
        },
      },
      writable: true,
    })
  })

  afterAll(() => {
    Object.defineProperty(global, 'localStorage', {
      value: originalLocalStorage,
      writable: true,
    })
  })

  beforeEach(() => {
    localStorage.clear()
    readableResets.forEach((reset) => reset())
  })

  afterEach(async () => {
    await new Promise(process.nextTick)
  })

  it('updates when user logs in with verified email', async () => {
    const unsub = user.subscribe((val) => {
      storeSet = val
    })

    // No getIdTokenResult: the store no longer decodes the role, so a user
    // object without one resolves - pages read the role from page data.
    const mockUserObj = {
      uid: 'user123',
      email: 'user@test.com',
      emailVerified: true,
    }

    authStateChangedCallback(mockUserObj)

    await new Promise(process.nextTick)

    // The uid is patched in from the auth object so the profile carries the
    // single user identifier, matching portal's store.
    expect(storeSet).toEqual({
      object: mockUserObj,
      profile: { uid: 'user123' },
    })

    unsub()
  })

  it('updates when user logs in with unverified email', async () => {
    const unsub = user.subscribe((val) => {
      storeSet = val
    })

    const mockUserObj = {
      uid: 'user123',
      email: 'user@test.com',
      emailVerified: false,
    }

    authStateChangedCallback(mockUserObj)

    await new Promise(process.nextTick)

    expect(localStorage.getItem('emailVerified')).toBe('false')
    expect(storeSet).toEqual({
      object: mockUserObj,
      profile: { uid: 'user123' },
    })

    unsub()
  })

  it('updates when user logs out', () => {
    const unsub = user.subscribe((val) => {
      storeSet = val
    })

    authStateChangedCallback(null)

    expect(storeSet).toBeNull()
    unsub()
  })

  it('loaded resolves when user data is defined', async () => {
    const loadedPromise = user.loaded()
    authStateChangedCallback(null)
    await expect(loadedPromise).resolves.toBe(true)
  })
})

describe('server firebase verifyToken', () => {
  it('resolves with token data if token is valid and not expired', async () => {
    const mockDoc = {
      exists: true,
      data: () => ({
        expires: { toDate: () => new Date(Date.now() + 100000) },
        consumable: false,
        consumers: [],
      }),
    }
    const mockGet = vi.fn(async () => mockDoc)
    mockAdminDb.collection.mockReturnValue({
      doc: vi.fn(() => ({ get: mockGet })),
    })

    const result = await verifyToken('token123')
    expect(result.consumable).toBe(false)
  })

  it('rejects if token does not exist', async () => {
    const mockDoc = { exists: false }
    const mockGet = vi.fn(async () => mockDoc)
    mockAdminDb.collection.mockReturnValue({
      doc: vi.fn(() => ({ get: mockGet })),
    })

    await expect(verifyToken('token123')).rejects.toBe('fake')
  })

  it('rejects if token expired', async () => {
    const mockDoc = {
      exists: true,
      data: () => ({
        expires: { toDate: () => new Date(Date.now() - 100000) },
      }),
    }
    const mockGet = vi.fn(async () => mockDoc)
    mockAdminDb.collection.mockReturnValue({
      doc: vi.fn(() => ({ get: mockGet })),
    })

    await expect(verifyToken('token123')).rejects.toBe('expired')
  })

  it('rejects if token consumed', async () => {
    const mockDoc = {
      exists: true,
      data: () => ({
        expires: { toDate: () => new Date(Date.now() + 100000) },
        consumable: true,
        consumers: ['user1'],
      }),
    }
    const mockGet = vi.fn(async () => mockDoc)
    mockAdminDb.collection.mockReturnValue({
      doc: vi.fn(() => ({ get: mockGet })),
    })

    await expect(verifyToken('token123')).rejects.toBe('consumed')
  })

  it('rejects if db get throws error', async () => {
    const mockGet = vi.fn(async () => {
      throw new Error('db error')
    })
    mockAdminDb.collection.mockReturnValue({
      doc: vi.fn(() => ({ get: mockGet })),
    })

    await expect(verifyToken('token123')).rejects.toBe('unknown')
  })
})

describe('email templates', () => {
  it('templates are loaded as strings', () => {
    expect(acceptEmailTemplate).toContain('<!doctype html>')
    expect(classReminderEmailTemplate).toContain('<!doctype html>')
    expect(inPersonClassEnrolledEmailTemplate).toContain('<!doctype html>')
    expect(interviewScheduledEmailTemplate).toContain('<!doctype html>')
    expect(onlineClassEnrolledEmailTemplate).toContain('<!doctype html>')
    expect(rejectionEmailTemplate).toContain('<!doctype html>')
    expect(scheduleInterviewEmailTemplate).toContain('<!doctype html>')
    expect(subEmailTemplate).toContain('<!doctype html>')
    expect(teachingReminderEmailTemplate).toContain('<!doctype html>')
    expect(waitlistEmailTemplate).toContain('<!doctype html>')
  })
})
