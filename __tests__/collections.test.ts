import { describe, it, expect } from 'vitest'
import coursesFile from '../src/lib/data/courses.json'
import * as optionLists from '../src/lib/data/index'
import { gbstemMidnight } from '../src/lib/shared/gbstemTime'
import {
  applicationsCollection,
  classFeedbackCollection,
  classesCollection,
  currentSemester,
  decisionsCollection,
  instructorFeedbackCollection,
  interviewTimesCollection,
  registrationsCollection,
  resolveSemester,
  semesterCollectionPath,
  semesterDates,
  semesterIdFromPath,
  subRequestsCollection,
  interviewAvailabilityCollection,
  withSemester,
} from '../src/lib/data/collections'
import { isAllowedMeetingLink } from '../src/lib/helpers/meetingLink'

describe('collections.ts', () => {
  // Guards the assumption the rest of this file's assertions are built on: that
  // currentSemester is a `{Spring,Fall}{2-digit year}` id (e.g. "Spring26"), not some other
  // format. Assertions below are parameterized off currentSemester (rather than hardcoding
  // e.g. "Spring26") so they don't need editing every time a new semester rolls in — this
  // check is what keeps that parameterization honest instead of silently matching anything.
  it('currentSemester matches the expected (Spring|Fall)\\d\\d format', () => {
    expect(currentSemester).toMatch(/^(Spring|Fall)\d\d$/)
  })

  it('exports semester-scoped subcollection paths for the current semester', () => {
    expect(applicationsCollection).toBe(
      `semesters/${currentSemester}/applications`,
    )
    expect(classFeedbackCollection).toBe(
      `semesters/${currentSemester}/classFeedback`,
    )
    expect(classesCollection).toBe(`semesters/${currentSemester}/classes`)
    expect(decisionsCollection).toBe(`semesters/${currentSemester}/decisions`)
    expect(instructorFeedbackCollection).toBe(
      `semesters/${currentSemester}/instructorFeedback`,
    )
    expect(interviewTimesCollection).toBe(
      `semesters/${currentSemester}/instructorInterviewTimes`,
    )
    expect(registrationsCollection).toBe(
      `semesters/${currentSemester}/registrations`,
    )
    expect(interviewAvailabilityCollection).toBe(
      `semesters/${currentSemester}/interviewAvailability`,
    )
  })

  it('leaves non-semesterized collections unchanged', () => {
    expect(subRequestsCollection).toBe('subRequests')
  })

  // semesterDates.json is hand-edited each semester rollover (no more Firestore document -
  // see § "Adding a New Semester" in README.md), so it's worth validating its shape here
  // rather than only discovering a typo/wrong-year mistake at runtime.
  describe('semesterDates', () => {
    const expectedYear = currentSemester.match(/\d\d$/)?.[0] as string

    it('has exactly the expected fields', () => {
      expect(Object.keys(semesterDates).sort()).toEqual(
        [
          'classesEnd',
          'classesStart',
          'instructorOrientation',
          'instructorOrientationLink',
          'instructorOrientationTime',
          'interviewsEnd',
          'interviewsStart',
          'newInstructorAppsDue',
          'newInstructorAppsOpen',
          'parentOrientation',
          'registrationsDue',
          'registrationsOpen',
          'returningInstructorAppsDue',
          'returningInstructorAppsOpen',
          'studentOrientation',
        ].sort(),
      )
    })

    // Object.entries() on a plain (non-index-signature) object type falls back to a
    // less-precise overload that types values as `unknown` - cast once here rather than at
    // every destructured usage below.
    const semesterDateEntries = (
      Object.entries(semesterDates) as Array<[string, string]>
    ).filter(
      ([field]) =>
        field !== 'instructorOrientationLink' &&
        field !== 'instructorOrientationTime',
    )

    it.each(semesterDateEntries)(
      '%s is a valid MM/DD/YY date whose year matches currentSemester',
      (_field, value) => {
        expect(value).toMatch(/^\d{2}\/\d{2}\/\d{2}$/)
        expect(new Date(value).toString()).not.toBe('Invalid Date')
        expect(value.slice(-2)).toBe(expectedYear)
      },
    )

    // The interview window replaced reading instructorOrientation as the
    // last day to interview; a window that ends before it starts would
    // offer applicants no slot at all.
    it('interviewsStart is on or before interviewsEnd', () => {
      expect(
        gbstemMidnight(semesterDates.interviewsStart).getTime(),
      ).toBeLessThanOrEqual(
        gbstemMidnight(semesterDates.interviewsEnd).getTime(),
      )
    })

    it('instructorOrientationLink is an allowed meeting link', () => {
      expect(semesterDates.instructorOrientationLink).toMatch(/^https:\/\//)
      expect(
        () => new URL(semesterDates.instructorOrientationLink),
      ).not.toThrow()
      expect(
        isAllowedMeetingLink(semesterDates.instructorOrientationLink),
      ).toBe(true)
    })

    // Bare `HH:mm`, like `classTimes` elsewhere in this codebase - no zone of
    // its own. `formatDateInGbstemTime` combines it with `instructorOrientation`
    // and anchors the result to `GBSTEM_TIME_ZONE`.
    it('instructorOrientationTime is a valid 24-hour HH:mm time', () => {
      expect(semesterDates.instructorOrientationTime).toMatch(
        /^([01]\d|2[0-3]):[0-5]\d$/,
      )
    })
  })

  describe('semesterCollectionPath', () => {
    it('builds a semesters/{semesterId}/{name} path', () => {
      expect(semesterCollectionPath('Fall25', 'registrations')).toBe(
        'semesters/Fall25/registrations',
      )
    })
  })

  describe('resolveSemester', () => {
    it('returns the given id when it is a known semester', () => {
      expect(resolveSemester('Fall25')).toBe('Fall25')
    })

    it('falls back to the current semester for an unknown id', () => {
      expect(resolveSemester('NotASemester')).toBe(currentSemester)
    })

    it('falls back to the current semester for null/undefined', () => {
      expect(resolveSemester(null)).toBe(currentSemester)
      expect(resolveSemester(undefined)).toBe(currentSemester)
    })
  })

  describe('semesterIdFromPath', () => {
    it('extracts the semester id from a semester-scoped path', () => {
      expect(semesterIdFromPath('semesters/Fall25/registrations')).toBe(
        'Fall25',
      )
    })

    it('returns null for a non-semester-scoped collection', () => {
      expect(semesterIdFromPath('subRequests')).toBeNull()
    })
  })

  describe('withSemester', () => {
    it('stamps the current semester by default', () => {
      expect(withSemester({ foo: 'bar' })).toEqual({
        foo: 'bar',
        semester: currentSemester,
      })
    })

    it('stamps an explicit semester when given one', () => {
      expect(withSemester({ foo: 'bar' }, 'Fall25')).toEqual({
        foo: 'bar',
        semester: 'Fall25',
      })
    })

    it('does not mutate the original object', () => {
      const original = { foo: 'bar' }
      withSemester(original, 'Fall25')
      expect(original).toEqual({ foo: 'bar' })
    })
  })
})

// The forms render these lists in keyed {#each} blocks by `name`, and store
// the name as the chosen value, so a repeated name crashes the form
// (each_key_duplicate) and makes two choices indistinguishable.
describe('option lists have unique names', () => {
  const lists: Record<string, { name: string }[]> = optionLists
  const duplicates = (names: string[]) =>
    names.filter((name, i) => names.indexOf(name) !== i)

  it.each(Object.keys(lists))('%s', (key) => {
    expect(duplicates(lists[key].map((item) => item.name))).toEqual([])
  })

  // `coursesJson` is the current half only; the other half becomes current at
  // rollover, so it is checked too.
  it.each(['fall', 'spring'])('courses.json, %s half', (half) => {
    const names = (coursesFile as { name: string; semester: string }[])
      .filter((course) => course.semester === half)
      .map((course) => course.name)
    expect(names.length).toBeGreaterThan(0)
    expect(duplicates(names)).toEqual([])
  })
})
