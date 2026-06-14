import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

const mocks = vi.hoisted(() => ({
  supabaseAdmin: vi.fn(),
}))

vi.mock('@/lib/supabase/admin', () => ({
  supabaseAdmin: mocks.supabaseAdmin,
}))

import {
  displayNameForUser,
  loadAccountState,
  loadPopularClassrooms,
  mapClassroomRow,
  mapJoinedClassroomRow,
} from '@/lib/account'

afterEach(() => {
  vi.clearAllMocks()
})

const user = { id: 'user-1', email: 'ada@example.com' }

function profileDb() {
  return {
    from: vi.fn(() => ({
      upsert: vi.fn(() => ({ error: null })),
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          single: vi.fn(() => ({ data: { id: user.id, display_name: 'Ada' }, error: null })),
        })),
      })),
    })),
  }
}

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

describe('account loaders', () => {
  it('falls back to the signed-in user when the optional profiles table is missing', async () => {
    const accountDb = {
      from: vi.fn((table: string) => {
        if (table === 'classrooms') {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                order: vi.fn(() => ({ data: [], error: null })),
              })),
            })),
          }
        }
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({ data: [], error: null })),
          })),
        }
      }),
    }
    const profileDb = {
      from: vi.fn(() => ({
        upsert: vi.fn(() => ({
          error: { code: '42P01', message: 'relation "public.profiles" does not exist' },
        })),
      })),
    }
    mocks.supabaseAdmin.mockReturnValueOnce(accountDb).mockReturnValueOnce(profileDb)

    await expect(loadAccountState(user as never)).resolves.toMatchObject({
      profile: null,
      profileName: 'ada@example.com',
      ownedClassrooms: [],
      joinedClassrooms: [],
      joinedClassroomsOutsideOwn: [],
    })
  })

  it('throws owned classroom query errors', async () => {
    const error = new Error('owned classroom query failed')
    const accountDb = {
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            order: vi.fn(() => ({ data: null, error })),
          })),
        })),
      })),
    }
    mocks.supabaseAdmin.mockReturnValueOnce(accountDb).mockReturnValueOnce(profileDb())

    await expect(loadAccountState(user as never)).rejects.toThrow(error)
  })

  it('throws joined classroom query errors', async () => {
    const error = new Error('joined classroom query failed')
    const accountDb = {
      from: vi.fn((table: string) => {
        if (table === 'classrooms') {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                order: vi.fn(() => ({ data: [], error: null })),
              })),
            })),
          }
        }
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({ data: null, error })),
          })),
        }
      }),
    }
    mocks.supabaseAdmin.mockReturnValueOnce(accountDb).mockReturnValueOnce(profileDb())

    await expect(loadAccountState(user as never)).rejects.toThrow(error)
  })

  it('throws popular classroom query errors', async () => {
    const error = new Error('popular classroom query failed')
    mocks.supabaseAdmin.mockReturnValueOnce({
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({ data: null, error })),
        })),
      })),
    })

    await expect(loadPopularClassrooms()).rejects.toThrow(error)
  })
})
