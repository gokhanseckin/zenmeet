import Link from 'next/link'
import { getUser } from '@/lib/auth'
import { displayNameForUser, getProfile } from '@/lib/account'
import { UserMenu } from './user-menu'

export async function AppHeader() {
  const user = await getUser()
  let profileName: string | null = null

  if (user) {
    const profile = await getProfile(user.id).catch(() => null)
    profileName = displayNameForUser(profile, user)
  }

  return (
    <header className="border-b bg-white">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-3 px-4 py-3 sm:px-6 sm:py-4">
        <Link href="/" className="flex-shrink-0 font-bold">■ Zenmeet</Link>
        <nav className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-x-3 gap-y-2 text-sm sm:flex-none sm:gap-4">
          <Link href="/classes" className="whitespace-nowrap text-neutral-700 hover:text-neutral-950">Join a class</Link>
          <Link href="/dashboard" className="whitespace-nowrap text-neutral-700 hover:text-neutral-950">Dashboard</Link>
          {user && profileName ? (
            UserMenu({ name: profileName, email: user.email })
          ) : (
            <Link href="/auth/sign-in" className="whitespace-nowrap rounded bg-orange-800 px-3 py-2 font-semibold text-white sm:px-4">
              Sign in
            </Link>
          )}
        </nav>
      </div>
    </header>
  )
}
