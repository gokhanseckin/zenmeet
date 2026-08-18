import { NextRequest, NextResponse } from 'next/server'
import { stripe } from '@/lib/stripe'
import { env } from '@/lib/env'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { handleStripeEvent, type WebhookDb } from '@/lib/stripe-webhook'

function supabaseWebhookDb(): WebhookDb {
  const db = supabaseAdmin()
  return {
    async wasProcessed(id) {
      const { data, error } = await db.from('stripe_events').select('id').eq('id', id).maybeSingle()
      if (error) throw new Error(error.message)
      return !!data
    },
    async markProcessed(id) {
      const { error } = await db.from('stripe_events').insert({ id })
      if (error && error.code !== '23505') throw new Error(error.message) // 23505 = concurrent duplicate delivery; upserts are idempotent, safe to ignore
    },
    async upsertMembership(m) {
      const { error } = await db.from('memberships').upsert({
        classroom_id: m.classroomId, student_id: m.studentId,
        stripe_customer_id: m.stripeCustomerId, stripe_subscription_id: m.stripeSubscriptionId,
        status: m.status, current_period_end: m.currentPeriodEnd?.toISOString() ?? null,
        stripe_subscription_created_at: m.subscriptionCreated?.toISOString() ?? null,
      }, { onConflict: 'student_id,classroom_id' })
      if (error) throw new Error(error.message)
    },
    async clearStripeAccount(accountId) {
      const { error } = await db.from('teachers')
        .update({ stripe_account_id: null })
        .eq('stripe_account_id', accountId)
      if (error) throw new Error(error.message)
    },
    async classroomOwnerAccount(classroomId) {
      const { data, error } = await db.from('classrooms')
        .select('teachers!inner(stripe_account_id)')
        .eq('id', classroomId)
        .maybeSingle()
      if (error) throw new Error(error.message)
      const row = data as { teachers: { stripe_account_id: string | null } | null } | null
      return row?.teachers?.stripe_account_id ?? null
    },
    async membershipSubscriptionId(classroomId, studentId) {
      const { data, error } = await db.from('memberships')
        .select('stripe_subscription_id')
        .eq('classroom_id', classroomId)
        .eq('student_id', studentId)
        .maybeSingle()
      if (error) throw new Error(error.message)
      const row = data as { stripe_subscription_id: string | null } | null
      return row?.stripe_subscription_id ?? null
    },
    async currentMembershipAuthority(classroomId, studentId) {
      const { data, error } = await db.from('memberships')
        .select('stripe_subscription_id, stripe_subscription_created_at, status')
        .eq('classroom_id', classroomId)
        .eq('student_id', studentId)
        .maybeSingle()
      if (error) throw new Error(error.message)
      const row = data as {
        stripe_subscription_id: string | null
        stripe_subscription_created_at: string | null
        status: string | null
      } | null
      const created = row?.stripe_subscription_created_at
      return {
        stripeSubscriptionId: row?.stripe_subscription_id ?? null,
        subscriptionCreated: created ? Math.floor(new Date(created).getTime() / 1000) : null,
        status: row?.status ?? null,
      }
    },
  }
}

export async function POST(req: NextRequest) {
  const body = await req.text()
  const sig = req.headers.get('stripe-signature')
  if (!sig) return NextResponse.json({ error: 'missing signature' }, { status: 400 })
  let event
  try {
    event = stripe().webhooks.constructEvent(body, sig, env().STRIPE_WEBHOOK_SECRET)
  } catch (err) {
    console.error('[stripe-webhook] signature verification failed', err)
    return NextResponse.json({ error: 'bad signature' }, { status: 400 })
  }
  try {
    await handleStripeEvent(event, supabaseWebhookDb())
  } catch (err) {
    console.error('[stripe-webhook] handler error', err)
    return NextResponse.json({ error: 'handler failed' }, { status: 500 }) // Stripe retries
  }
  return NextResponse.json({ received: true })
}
