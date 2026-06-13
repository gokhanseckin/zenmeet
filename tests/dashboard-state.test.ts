import { describe, expect, it } from 'vitest'
import { ClassroomSetupChecklist } from '@/app/dashboard/setup-checklist'

function renderText(node: any): string {
  if (node == null || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(renderText).join(' ')
  return renderText(node.props?.children)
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
})
