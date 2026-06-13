import Link from 'next/link'
import { requireUser, ensureTeacher } from '@/lib/auth'
import { loadAccountState } from '@/lib/account'
import { dashboardCtas } from '@/lib/account-state'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { CreateClassroomForm } from './create-classroom-form'
import { ClassroomSetupChecklist } from './setup-checklist'

export const dynamic = 'force-dynamic'

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value
}

function formatPrice(amount: number | null, currency: string) {
  if (!amount) return 'No price set'
  return new Intl.NumberFormat('en', { style: 'currency', currency }).format(amount / 100)
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ c?: string; create?: string | string[]; error?: string | string[] }>
}) {
  const params = await searchParams
  const c = firstParam(params.c)
  const create = firstParam(params.create)
  const error = firstParam(params.error)
  const user = await requireUser('/dashboard')
  const teacher = await ensureTeacher(user.id)
  const account = await loadAccountState(user)
  const ctas = dashboardCtas({
    ownedClassrooms: account.ownedClassrooms,
    joinedClassroomsOutsideOwn: account.joinedClassroomsOutsideOwn,
  })
  const currentOwnedClassroom = account.ownedClassrooms.find((classroom) => classroom.id === c) ?? account.ownedClassrooms[0] ?? null
  const showCreateForm = create === 'classroom'
  let scheduleCount = 0

  if (currentOwnedClassroom) {
    const { count } = await supabaseAdmin()
      .from('class_schedules')
      .select('*', { count: 'exact', head: true })
      .eq('classroom_id', currentOwnedClassroom.id)
    scheduleCount = count ?? 0
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="font-mono text-xs uppercase tracking-widest text-neutral-500">Signed in as {account.profileName}</p>
        <h1 className="mt-1 text-2xl font-bold">Dashboard</h1>
      </div>

      {error === 'publish' && (
        <div className="rounded bg-red-50 p-3 text-sm text-red-800">
          Couldn&apos;t publish that classroom. Check the setup steps and try again.
        </div>
      )}

      {(ctas.showCreateClassroom || ctas.showJoinClass) && (
        <div className="grid gap-3 sm:grid-cols-2">
          {ctas.showCreateClassroom && (
            <Link href="/dashboard?create=classroom" className="rounded border p-4 hover:border-orange-800">
              <p className="font-semibold">Create classroom</p>
              <p className="mt-1 text-sm text-neutral-600">Teach live classes with your own meeting provider and Stripe.</p>
            </Link>
          )}
          {ctas.showJoinClass && (
            <Link href="/classes" className="rounded border p-4 hover:border-orange-800">
              <p className="font-semibold">Join a class</p>
              <p className="mt-1 text-sm text-neutral-600">Find a class you already belong to or discover a new one.</p>
            </Link>
          )}
        </div>
      )}

      {showCreateForm && <CreateClassroomForm error={error} />}

      {account.ownedClassrooms.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl font-semibold">Teaching</h2>
            <Link className="text-sm text-orange-800 underline" href="/dashboard?create=classroom">Create another classroom</Link>
          </div>
          <div className="grid gap-3">
            {account.ownedClassrooms.map((classroom) => (
              <div key={classroom.id} className="rounded border p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold">{classroom.title}</h3>
                    <a className="text-sm text-orange-800 underline" href={`/${classroom.slug}`}>
                      zenmeet.me/{classroom.slug}
                    </a>
                  </div>
                  <span className={`rounded px-2 py-1 text-xs font-semibold ${classroom.status === 'published' ? 'bg-green-50 text-green-700' : 'bg-orange-50 text-orange-800'}`}>
                    {classroom.status}
                  </span>
                </div>
                <p className="mt-2 text-sm text-neutral-600">
                  {formatPrice(classroom.priceAmount, classroom.currency)} &middot; {classroom.activeMemberCount} active member{classroom.activeMemberCount === 1 ? '' : 's'}
                </p>
                <div className="mt-3 flex flex-wrap gap-3 text-sm">
                  <Link className="text-orange-800 underline" href={`/dashboard?c=${classroom.id}`}>Manage</Link>
                  <Link className="text-orange-800 underline" href={`/dashboard/schedule?c=${classroom.id}`}>Schedule</Link>
                </div>
              </div>
            ))}
          </div>
          {currentOwnedClassroom && (
            <ClassroomSetupChecklist
              teacher={teacher}
              classroom={{
                id: currentOwnedClassroom.id,
                title: currentOwnedClassroom.title,
                slug: currentOwnedClassroom.slug,
                provider: currentOwnedClassroom.provider,
                price_amount: currentOwnedClassroom.priceAmount,
              }}
              scheduleCount={scheduleCount}
            />
          )}
          {ctas.showJoinClass && (
            <Link className="inline-block text-sm text-orange-800 underline" href="/classes">Join a class</Link>
          )}
        </section>
      )}

      {account.joinedClassroomsOutsideOwn.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Learning</h2>
          <ul className="divide-y rounded border">
            {account.joinedClassroomsOutsideOwn.map((classroom) => (
              <li key={classroom.id} className="flex items-center justify-between gap-3 p-4 text-sm">
                <div>
                  <Link className="font-semibold text-orange-800 underline" href={`/my/${classroom.slug}`}>
                    {classroom.title}
                  </Link>
                  <p className="text-neutral-600">zenmeet.me/{classroom.slug}</p>
                </div>
                <span className="rounded bg-neutral-100 px-2 py-1 text-xs font-semibold text-neutral-700">
                  {classroom.membershipStatus}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
