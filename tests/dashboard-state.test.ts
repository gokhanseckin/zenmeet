import { describe, expect, it } from 'vitest'
import { canPublish } from '@/lib/publish'

describe('classroom setup checklist source of truth', () => {
  it('uses real publish prerequisites instead of legacy onboarding step', () => {
    const check = canPublish({
      teacher: {
        stripe_account_id: null,
        zoom_tokens_enc: null,
        google_tokens_enc: null,
      },
      classroom: {
        title: 'Draft Yoga',
        price_amount: null,
        provider: 'meet',
      },
      scheduleCount: 0,
    })

    expect(check).toEqual({
      ok: false,
      missing: ['price', 'stripe', 'meeting_provider', 'schedule'],
    })
  })
})
