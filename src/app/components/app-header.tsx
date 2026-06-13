import Link from 'next/link'
import { getUser } from '@/lib/auth'
import { displayNameForUser, ensureProfile } from '@/lib/account'
import { UserMenu } from './user-menu'

export async function AppHeader() {
  const user = await getUser()
  let profileName: string | null = null

  if (user) {
    const profile = await ensureProfile(user)
    profileName = displayNameForUser(profile, user)
  }

  return (
    <header className="border-b bg-white">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
        <Link href="/" className="font-bold">■ Zenmeet</Link>
        <nav className="flex items-center gap-4 text-sm">
          <Link href="/classes" className="text-neutral-700 hover:text-neutral-950">Join a class</Link>
          <Link href="/dashboard" className="text-neutral-700 hover:text-neutral-950">Dashboard</Link>
          {user && profileName ? (
            UserMenu({ name: profileName, email: user.email })
          ) : (
            <Link href="/auth/sign-in" className="rounded bg-orange-800 px-4 py-2 font-semibold text-white">
              Sign in
            </Link>
          )}
        </nav>
      </div>
    </header>
  )
}
