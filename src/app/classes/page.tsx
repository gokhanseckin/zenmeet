import Link from 'next/link'
import { loadPopularClassrooms } from '@/lib/account'
import { getUser } from '@/lib/auth'
import { PopularClasses } from './popular-classes'

export const dynamic = 'force-dynamic'

export default async function ClassesPage() {
  const [user, classes] = await Promise.all([
    getUser(),
    loadPopularClassrooms(),
  ])

  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Popular classes</h1>
          <p className="mt-2 max-w-2xl text-neutral-600">
            Discover live classes from teachers publishing on Zenmeet.
          </p>
        </div>
        {user ? (
          <Link href="/dashboard?create=classroom" className="rounded bg-orange-800 px-4 py-2 text-sm font-semibold text-white">
            Create classroom
          </Link>
        ) : (
          <Link href="/auth/sign-in?next=/classes" className="rounded bg-orange-800 px-4 py-2 text-sm font-semibold text-white">
            Sign in
          </Link>
        )}
      </div>

      <div className="mt-8">
        {PopularClasses({ classes })}
      </div>
    </main>
  )
}
