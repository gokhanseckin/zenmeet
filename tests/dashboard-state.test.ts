import { describe, expect, it, vi } from 'vitest'

vi.mock('@/app/actions/classroom', () => ({
  publishClassroom: vi.fn(),
}))

import { ClassroomSetupChecklist } from '@/app/dashboard/setup-checklist'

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

const completeTeacher = {
  stripe_account_id: 'acct_123',
  zoom_tokens_enc: null,
  google_tokens_enc: 'google-token',
}

const completeClassroom = {
  id: 'class-ready',
  title: 'Ready Yoga',
  price_amount: 1900,
  provider: 'meet' as const,
}

describe('classroom setup checklist source of truth', () => {
  it('uses real publish prerequisites instead of legacy onboarding step', () => {
    const teacher = {
      stripe_account_id: null,
      zoom_tokens_enc: null,
      google_tokens_enc: null,
      onboarding_step: 'done',
    }

    const node = ClassroomSetupChecklist({
      teacher,
      classroom: {
        id: 'class-draft',
        title: 'Draft Yoga',
        price_amount: null,
        provider: 'meet',
      },
      scheduleCount: 0,
    })

    const text = renderText(node)

    expect(text).toContain('4 items left before publishing.')
    expect(text).toContain('Draft')
    expect(text).toContain('Set monthly price')
    expect(text).toContain('Connect Stripe')
    expect(text).toContain('Connect meeting provider')
    expect(text).toContain('Add schedule')
    expect(text).not.toContain('Ready to publish.')
  })

  it('preserves the selected classroom on checklist links', () => {
    const node = ClassroomSetupChecklist({
      teacher: {
        stripe_account_id: null,
        zoom_tokens_enc: null,
        google_tokens_enc: null,
      },
      classroom: {
        id: 'class-selected',
        title: 'Draft Yoga',
        price_amount: null,
        provider: 'meet',
      },
      scheduleCount: 0,
    })

    const links = findElements(node, (element) => !!element.props?.href)
    const hrefs = links.map((link) => link.props?.href)

    expect(hrefs).toContain('/dashboard?c=class-selected')
    expect(hrefs).toContain('/dashboard/schedule?c=class-selected')
    expect(hrefs.every((href) => String(href).includes('c=class-selected'))).toBe(true)
  })

  it('shows a publish button when the real prerequisites are complete', () => {
    const node = ClassroomSetupChecklist({
      teacher: completeTeacher,
      classroom: completeClassroom,
      scheduleCount: 1,
    })

    const text = renderText(node)
    const forms = findElements(node, (element) => element.type === 'form')

    expect(text).toContain('Ready to publish.')
    expect(text).toContain('Publish now')
    expect(forms).toHaveLength(1)
  })
})
