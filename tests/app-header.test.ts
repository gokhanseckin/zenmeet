import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  getProfile: vi.fn(),
}))

vi.mock('@/lib/auth', () => ({
  getUser: mocks.getUser,
}))

vi.mock('@/lib/account', () => ({
  getProfile: mocks.getProfile,
  displayNameForUser: (profile: { display_name?: string }, user: { email?: string }) =>
    profile?.display_name?.trim() || user.email || 'Zenmeet user',
}))

import { AppHeader } from '@/app/components/app-header'

type ElementLike = { type?: unknown; props?: { children?: unknown; [key: string]: unknown } }

function asElement(node: unknown): ElementLike | null {
  return node && typeof node === 'object' && !Array.isArray(node) ? (node as ElementLike) : null
}

function renderText(node: unknown): string {
  if (node == null || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(renderText).join(' ')
  return renderText(asElement(node)?.props?.children)
}

function findElements(node: unknown, predicate: (node: ElementLike) => boolean): ElementLike[] {
  if (node == null || typeof node === 'boolean' || typeof node === 'string' || typeof node === 'number') {
    return []
  }

  const element = asElement(node)
  const matches = element && predicate(element) ? [element] : []
  const children = element?.props?.children
  const childMatches = Array.isArray(children)
    ? children.flatMap((child) => findElements(child, predicate))
    : findElements(children, predicate)

  return [...matches, ...childMatches]
}

describe('AppHeader', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders sign in for anonymous users', async () => {
    mocks.getUser.mockResolvedValue(null)

    const node = await AppHeader()

    expect(renderText(node)).toContain('Sign in')
    expect(mocks.getProfile).not.toHaveBeenCalled()
  })

  it('renders shared navigation links', async () => {
    mocks.getUser.mockResolvedValue(null)

    const node = await AppHeader()

    const joinLink = findElements(node, (element) => element.props?.href === '/classes')
    const dashboardLink = findElements(node, (element) => element.props?.href === '/dashboard')

    expect(joinLink).toHaveLength(1)
    expect(renderText(joinLink[0])).toContain('Join a class')
    expect(dashboardLink).toHaveLength(1)
    expect(renderText(dashboardLink[0])).toContain('Dashboard')
  })

  it('renders signed-in user name and logout', async () => {
    mocks.getUser.mockResolvedValue({ id: 'user-1', email: 'ada@example.com' })
    mocks.getProfile.mockResolvedValue({ display_name: 'Ada' })

    const node = await AppHeader()

    expect(mocks.getProfile).toHaveBeenCalledWith('user-1')
    expect(renderText(node)).toContain('Ada')
    expect(renderText(node)).toContain('Logout')
  })

  it('uses email fallback if profile lookup fails', async () => {
    mocks.getUser.mockResolvedValue({ id: 'user-1', email: 'ada@example.com' })
    mocks.getProfile.mockRejectedValue(new Error('database unavailable'))

    const node = await AppHeader()

    expect(renderText(node)).toContain('ada@example.com')
    expect(renderText(node)).toContain('Logout')
  })

  it('renders logout as a POST form', async () => {
    mocks.getUser.mockResolvedValue({ id: 'user-1', email: 'ada@example.com' })
    mocks.getProfile.mockResolvedValue({ display_name: 'Ada' })

    const node = await AppHeader()

    const forms = findElements(node, (element) => element.type === 'form')
    expect(forms).toHaveLength(1)
    expect(forms[0].props).toMatchObject({
      action: '/auth/sign-out',
      method: 'post',
    })
  })
})
