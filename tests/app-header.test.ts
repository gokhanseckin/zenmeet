import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  ensureProfile: vi.fn(),
}))

vi.mock('@/lib/auth', () => ({
  getUser: mocks.getUser,
}))

vi.mock('@/lib/account', () => ({
  ensureProfile: mocks.ensureProfile,
  displayNameForUser: (profile: { display_name?: string }, user: { email?: string }) =>
    profile?.display_name?.trim() || user.email || 'Zenmeet user',
}))

import { AppHeader } from '@/app/components/app-header'

function renderText(node: any): string {
  if (node == null || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(renderText).join(' ')
  return renderText(node.props?.children)
}

describe('AppHeader', () => {
  it('renders sign in for anonymous users', async () => {
    mocks.getUser.mockResolvedValue(null)

    const node = await AppHeader()

    expect(renderText(node)).toContain('Sign in')
  })

  it('renders signed-in user name and logout', async () => {
    mocks.getUser.mockResolvedValue({ id: 'user-1', email: 'ada@example.com' })
    mocks.ensureProfile.mockResolvedValue({ display_name: 'Ada' })

    const node = await AppHeader()

    expect(renderText(node)).toContain('Ada')
    expect(renderText(node)).toContain('Logout')
  })
})
