import 'server-only'
import type { User } from '@supabase/supabase-js'
import { supabaseAdmin } from '@/lib/supabase/admin'
import {
  activeMembershipCount,
  joinedOutsideOwn,
  sortPopularClassrooms,
  type ClassroomSummary,
  type JoinedClassroomSummary,
} from '@/lib/account-state'

type ProfileRow = {
  id?: string
  display_name?: string | null
  email?: string | null
}

type ClassroomRow = {
  id: string
  slug: string
  title: string
  description: string | null
  provider: 'zoom' | 'meet'
  status: 'draft' | 'published'
  price_amount: number | null
  currency: string
  trial_days: number
  teacher_id: string
  memberships?: { status: string | null }[] | null
}

type JoinedClassroomRow = {
  status: string
  classrooms: ClassroomRow | ClassroomRow[] | null
}

export function displayNameForUser(profile: ProfileRow | null, user: Pick<User, 'email'>) {
  const name = profile?.display_name?.trim()
  return name || user.email || 'Zenmeet user'
}

export async function getProfile(userId: string) {
  const { data, error } = await supabaseAdmin().from('profiles').select('*').eq('id', userId).maybeSingle()
  if (isMissingRelationError(error)) return null
  if (error) throw error
  return data as ProfileRow | null
}

function isMissingRelationError(error: { code?: string; message?: string } | null | undefined) {
  return error?.code === '42P01' || error?.message?.includes('relation "public.profiles" does not exist')
}

export function mapClassroomRow(row: ClassroomRow): ClassroomSummary {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description ?? '',
    provider: row.provider,
    status: row.status,
    priceAmount: row.price_amount,
    currency: row.currency,
    trialDays: row.trial_days,
    teacherId: row.teacher_id,
    activeMemberCount: activeMembershipCount(row.memberships ?? []),
  }
}

export function mapJoinedClassroomRow(row: JoinedClassroomRow): JoinedClassroomSummary | null {
  const classroom = Array.isArray(row.classrooms) ? row.classrooms[0] : row.classrooms
  if (!classroom) return null
  return {
    ...mapClassroomRow(classroom),
    membershipStatus: row.status,
  }
}

export async function ensureProfile(user: User) {
  const db = supabaseAdmin()
  const { error: upsertError } = await db.from('profiles').upsert({
    id: user.id,
    email: user.email ?? '',
  }, { onConflict: 'id', ignoreDuplicates: true })
  if (isMissingRelationError(upsertError)) return null
  if (upsertError) throw upsertError

  const { data, error } = await db.from('profiles').select('*').eq('id', user.id).single()
  if (isMissingRelationError(error)) return null
  if (error) throw error
  return data as ProfileRow
}

export async function loadAccountState(user: User) {
  const db = supabaseAdmin()
  const profile = await ensureProfile(user)

  const { data: ownedRows, error: ownedError } = await db.from('classrooms')
    .select('id, slug, title, description, provider, status, price_amount, currency, trial_days, teacher_id, memberships(status)')
    .eq('teacher_id', user.id)
    .order('created_at')
  if (ownedError) throw ownedError

  const ownedClassrooms = ((ownedRows ?? []) as ClassroomRow[]).map(mapClassroomRow)

  const { data: joinedRows, error: joinedError } = await db.from('memberships')
    .select('status, classrooms(id, slug, title, description, provider, status, price_amount, currency, trial_days, teacher_id, memberships(status))')
    .eq('student_id', user.id)
  if (joinedError) throw joinedError

  const joinedClassrooms = ((joinedRows ?? []) as JoinedClassroomRow[])
    .map(mapJoinedClassroomRow)
    .filter((classroom): classroom is JoinedClassroomSummary => classroom !== null)
  const joinedClassroomsOutsideOwn = joinedOutsideOwn(joinedClassrooms, ownedClassrooms)

  return {
    profile,
    profileName: displayNameForUser(profile, user),
    ownedClassrooms,
    joinedClassrooms,
    joinedClassroomsOutsideOwn,
  }
}

export async function loadPopularClassrooms() {
  const { data, error } = await supabaseAdmin().from('classrooms')
    .select('id, slug, title, description, provider, status, price_amount, currency, trial_days, teacher_id, memberships(status)')
    .eq('status', 'published')
  if (error) throw error

  return sortPopularClassrooms(((data ?? []) as ClassroomRow[]).map(mapClassroomRow))
}
