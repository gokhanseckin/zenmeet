import { ACTIVE_STATUSES } from '@/lib/unlock'

export type ClassroomSummary = {
  id: string
  slug: string
  title: string
  description: string
  provider: 'zoom' | 'meet'
  status: 'draft' | 'published'
  priceAmount: number | null
  currency: string
  trialDays: number
  teacherId: string
  activeMemberCount: number
}

export type JoinedClassroomSummary = ClassroomSummary & {
  membershipStatus: string
}

export type MembershipStatusLike = {
  status: string | null
}

export function activeMembershipCount(memberships: MembershipStatusLike[]) {
  return memberships.filter((membership) => ACTIVE_STATUSES.has(membership.status ?? '')).length
}

export function joinedOutsideOwn(
  joinedClassrooms: JoinedClassroomSummary[],
  ownedClassrooms: ClassroomSummary[],
) {
  const ownedIds = new Set(ownedClassrooms.map((classroom) => classroom.id))
  return joinedClassrooms.filter((classroom) => !ownedIds.has(classroom.id))
}

export function dashboardCtas(args: {
  ownedClassrooms: ClassroomSummary[]
  joinedClassroomsOutsideOwn: JoinedClassroomSummary[]
}) {
  const hasOwnedClassroom = args.ownedClassrooms.length > 0
  const hasJoinedClassroom = args.joinedClassroomsOutsideOwn.length > 0

  return {
    showCreateClassroom: !hasOwnedClassroom,
    showJoinClass: !hasJoinedClassroom,
  }
}

export function sortPopularClassrooms(classrooms: ClassroomSummary[], limit = 10) {
  return [...classrooms]
    .filter((classroom) => classroom.status === 'published')
    .sort((a, b) => {
      const countDiff = b.activeMemberCount - a.activeMemberCount
      if (countDiff !== 0) return countDiff
      return a.title.localeCompare(b.title)
    })
    .slice(0, limit)
}
