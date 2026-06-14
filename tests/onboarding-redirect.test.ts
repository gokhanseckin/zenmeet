import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  redirect: vi.fn((path: string) => {
    throw new Error(`NEXT_REDIRECT:${path}`)
  }),
}))

vi.mock('@/lib/auth', () => ({
  getUser: mocks.getUser,
}))

vi.mock('next/navigation', () => ({
  redirect: mocks.redirect,
}))

import Onboarding from '@/app/onboarding/page'

describe('/onboarding compatibility redirect', () => {
  it('redirects anonymous stale step URLs to sign in', async () => {
    mocks.getUser.mockResolvedValue(null)

    await expect(Onboarding({
      searchParams: Promise.resolve({ step: 'schedule' }),
    })).rejects.toThrow('NEXT_REDIRECT:/auth/sign-in?next=%2Fdashboard%3Fcreate%3Dclassroom')
  })

  it('redirects signed-in users to the unified dashboard create flow', async () => {
    mocks.getUser.mockResolvedValue({ id: 'user-1', email: 'ada@example.com' })

    await expect(Onboarding({
      searchParams: Promise.resolve({ step: 'schedule' }),
    })).rejects.toThrow('NEXT_REDIRECT:/dashboard?create=classroom')
  })
})
