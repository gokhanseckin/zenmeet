import { describe, expect, it } from 'vitest'
import {
  activeMembershipCount,
  dashboardCtas,
  joinedOutsideOwn,
  sortPopularClassrooms,
  type ClassroomSummary,
  type JoinedClassroomSummary,
} from '@/lib/account-state'

const owned: ClassroomSummary = {
  id: 'class-own',
  slug: 'owned',
  title: 'Owned Class',
  description: 'Owned',
  provider: 'meet',
  status: 'published',
  priceAmount: 1900,
  currency: 'usd',
  trialDays: 7,
  teacherId: 'user-1',
  activeMemberCount: 3,
}

const joined: JoinedClassroomSummary = {
  ...owned,
  id: 'class-joined',
  slug: 'joined',
  title: 'Joined Class',
  teacherId: 'teacher-2',
  membershipStatus: 'active',
}

describe('dashboardCtas', () => {
  it('shows both CTAs for a signed-in user with no classroom and no joined class', () => {
    expect(dashboardCtas({ ownedClassrooms: [], joinedClassroomsOutsideOwn: [] })).toEqual({
      showCreateClassroom: true,
      showJoinClass: true,
    })
  })

  it('shows create classroom for joined-class-only users', () => {
    expect(dashboardCtas({ ownedClassrooms: [], joinedClassroomsOutsideOwn: [joined] })).toEqual({
      showCreateClassroom: true,
      showJoinClass: false,
    })
  })

  it('shows join class for classroom-only users', () => {
    expect(dashboardCtas({ ownedClassrooms: [owned], joinedClassroomsOutsideOwn: [] })).toEqual({
      showCreateClassroom: false,
      showJoinClass: true,
    })
  })

  it('does not show either empty-state CTA when the user has both teaching and learning activity', () => {
    expect(dashboardCtas({ ownedClassrooms: [owned], joinedClassroomsOutsideOwn: [joined] })).toEqual({
      showCreateClassroom: false,
      showJoinClass: false,
    })
  })
})

describe('joinedOutsideOwn', () => {
  it('excludes a user-owned classroom from learning state decisions', () => {
    const ownMembership: JoinedClassroomSummary = {
      ...owned,
      membershipStatus: 'active',
    }

    expect(joinedOutsideOwn([ownMembership, joined], [owned])).toEqual([joined])
  })
})

describe('popular classroom sorting', () => {
  it('counts active statuses only', () => {
    expect(activeMembershipCount([
      { status: 'trialing' },
      { status: 'active' },
      { status: 'past_due' },
      { status: 'canceled' },
      { status: null },
    ])).toBe(3)
  })

  it('sorts published classes by active student count and limits to ten', () => {
    const classes = Array.from({ length: 12 }, (_, index) => ({
      ...owned,
      id: `class-${index}`,
      slug: `class-${index}`,
      title: `Class ${index}`,
      activeMemberCount: index,
    }))

    const result = sortPopularClassrooms(classes)

    expect(result).toHaveLength(10)
    expect(result.map((item) => item.activeMemberCount)).toEqual([11, 10, 9, 8, 7, 6, 5, 4, 3, 2])
  })

  it('filters out draft classrooms', () => {
    const draft: ClassroomSummary = {
      ...owned,
      id: 'class-draft',
      slug: 'draft',
      title: 'Draft Class',
      status: 'draft',
      activeMemberCount: 99,
    }

    expect(sortPopularClassrooms([draft, owned])).toEqual([owned])
  })

  it('uses title ascending as the tie-breaker for equal active student counts', () => {
    const beta: ClassroomSummary = {
      ...owned,
      id: 'class-beta',
      slug: 'beta',
      title: 'Beta Class',
      activeMemberCount: 10,
    }
    const alpha: ClassroomSummary = {
      ...owned,
      id: 'class-alpha',
      slug: 'alpha',
      title: 'Alpha Class',
      activeMemberCount: 10,
    }

    expect(sortPopularClassrooms([beta, alpha]).map((item) => item.title)).toEqual([
      'Alpha Class',
      'Beta Class',
    ])
  })
})
