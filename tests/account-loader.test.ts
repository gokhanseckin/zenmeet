import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

const mocks = vi.hoisted(() => ({
  supabaseAdmin: vi.fn(),
}))

vi.mock('@/lib/supabase/admin', () => ({
  supabaseAdmin: mocks.supabaseAdmin,
}))

import { displayNameForUser, mapClassroomRow, mapJoinedClassroomRow } from '@/lib/account'

describe('displayNameForUser', () => {
  it('uses profile display name before email', () => {
    expect(displayNameForUser({ display_name: 'Ada Lovelace' }, { email: 'ada@example.com' })).toBe('Ada Lovelace')
  })

  it('falls back to email when profile name is blank', () => {
    expect(displayNameForUser({ display_name: '   ' }, { email: 'ada@example.com' })).toBe('ada@example.com')
  })
})

describe('classroom mapping', () => {
  it('maps classroom rows to summaries', () => {
    expect(mapClassroomRow({
      id: 'class-1',
      slug: 'morning-yoga',
      title: 'Morning Yoga',
      description: 'Start gently',
      provider: 'meet',
      status: 'published',
      price_amount: 1900,
      currency: 'usd',
      trial_days: 7,
      teacher_id: 'teacher-1',
      memberships: [{ status: 'active' }, { status: 'canceled' }],
    })).toMatchObject({
      id: 'class-1',
      slug: 'morning-yoga',
      priceAmount: 1900,
      teacherId: 'teacher-1',
      activeMemberCount: 1,
    })
  })

  it('maps joined membership rows through their classroom', () => {
    expect(mapJoinedClassroomRow({
      status: 'trialing',
      classrooms: {
        id: 'class-2',
        slug: 'pilates',
        title: 'Pilates',
        description: '',
        provider: 'zoom',
        status: 'published',
        price_amount: 2500,
        currency: 'usd',
        trial_days: 0,
        teacher_id: 'teacher-2',
        memberships: [{ status: 'trialing' }, { status: 'past_due' }],
      },
    })).toMatchObject({
      id: 'class-2',
      slug: 'pilates',
      membershipStatus: 'trialing',
      activeMemberCount: 2,
    })
  })
})
