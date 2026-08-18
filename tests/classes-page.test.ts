import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

const mocks = vi.hoisted(() => ({
  loadPopularClassrooms: vi.fn(),
  getUser: vi.fn(),
}))

vi.mock('@/lib/account', () => ({
  loadPopularClassrooms: mocks.loadPopularClassrooms,
}))

vi.mock('@/lib/auth', () => ({
  getUser: mocks.getUser,
}))

import ClassesPage from '@/app/classes/page'

function renderText(node: unknown): string {
  if (node == null || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(renderText).join(' ')
  const props = (node as { props?: { children?: unknown } }).props
  return renderText(props?.children)
}

describe('/classes', () => {
  it('renders popular published classes', async () => {
    mocks.getUser.mockResolvedValue({ id: 'user-1' })
    mocks.loadPopularClassrooms.mockResolvedValue([{
      id: 'class-1',
      slug: 'yoga',
      title: 'Morning Yoga',
      description: 'Start gently',
      provider: 'meet',
      status: 'published',
      priceAmount: 1900,
      currency: 'usd',
      trialDays: 7,
      teacherId: 'teacher-1',
      activeMemberCount: 4,
    }])

    const text = renderText(await ClassesPage())

    expect(text).toContain('Popular classes')
    expect(text).toContain('Morning Yoga')
    expect(text).toContain('4 students')
    expect(text).toContain('Create classroom')
  })

  it('renders an empty state when no classes are published', async () => {
    mocks.getUser.mockResolvedValue(null)
    mocks.loadPopularClassrooms.mockResolvedValue([])

    const text = renderText(await ClassesPage())

    expect(text).toContain('No public classes yet')
    expect(text).toContain('Sign in')
  })
})
