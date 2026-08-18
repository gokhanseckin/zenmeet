import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  notFound: vi.fn(),
}))

vi.mock('@/lib/auth', () => ({
  getUser: mocks.getUser,
}))

vi.mock('next/navigation', () => ({
  notFound: mocks.notFound,
}))

function renderText(node: unknown): string {
  if (node == null || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(renderText).join(' ')
  const props = (node as { props?: { children?: unknown } }).props
  return renderText(props?.children)
}

const classroom = {
  id: 'cls-1',
  slug: 'yoga',
  title: 'Morning Yoga',
  description: 'Start gently',
  provider: 'meet',
  price_amount: 1900,
  currency: 'usd',
  trial_days: 7,
  status: 'published',
}

type MockQuery = {
  select(): MockQuery
  eq(): MockQuery
  in(): MockQuery
  gt(): MockQuery
  order(): MockQuery
  limit(): MockQuery
  single(): Promise<{ data: unknown }>
  maybeSingle(): Promise<{ data: unknown }>
  then(resolve: (value: { count: number }) => void): Promise<void>
}

function makeQuery(table: string) {
  const query: MockQuery = {
    select() { return query },
    eq() { return query },
    in() { return query },
    gt() { return query },
    order() { return query },
    limit() { return query },
    single() {
      if (table === 'classrooms') return Promise.resolve({ data: classroom })
      return Promise.resolve({ data: null })
    },
    maybeSingle() {
      if (table === 'sessions') {
        return Promise.resolve({
          data: {
            id: 'sess-1',
            starts_at: '2026-06-20T10:00:00.000Z',
          },
        })
      }
      return Promise.resolve({ data: null })
    },
    then(resolve: (value: { count: number }) => void) {
      return Promise.resolve({ count: 0 }).then(resolve)
    },
  }
  return query
}

vi.mock('@/lib/supabase/admin', () => ({
  supabaseAdmin: () => ({
    from: (table: string) => makeQuery(table),
  }),
}))

import ClassroomPage from '@/app/[slug]/page'

describe('/[slug] public classroom page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.getUser.mockResolvedValue(null)
  })

  it('does not advertise trial days on public class pages', async () => {
    const text = renderText(await ClassroomPage({ params: Promise.resolve({ slug: 'yoga' }) }))

    expect(text).not.toContain('days free')
  })
})
