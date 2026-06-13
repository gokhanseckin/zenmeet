# Unified Dashboard Onboarding Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a unified Zenmeet account experience where every signed-in user can both create classrooms and join classes without choosing a role.

**Architecture:** Add small shared account/profile helpers, a reusable auth-aware header, a unified `/dashboard`, and a `/classes` discovery page. Keep the existing teacher/student tables as capability records while deriving product state from owned classrooms and joined memberships. Convert the old onboarding route into an auth-safe compatibility path rather than the primary app entry.

**Tech Stack:** Next.js 16 App Router Server Components, React 19, Supabase SSR/Admin clients, Tailwind CSS, Vitest.

---

## Local Next 16 Notes

Read before editing code:

- `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/page.md`: `params` and `searchParams` are promises.
- `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/layout.md`: layouts can use `cookies()`, but query params belong in pages or client components.
- `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/redirect.md`: `redirect()` throws and should be outside `try/catch`.
- `node_modules/next/dist/docs/01-app/03-api-reference/01-directives/use-server.md`: authenticate/authorize in Server Functions and return only needed data.

## File Structure

- Create `supabase/migrations/0009_profiles.sql`: shared profile table keyed by auth user id.
- Create `src/lib/account-state.ts`: pure dashboard/discovery state helpers and types.
- Create `src/lib/account.ts`: server-side Supabase loaders for profiles, owned classrooms, joined classrooms, and popular classes.
- Create `src/app/components/app-header.tsx`: server-rendered header used by root layout.
- Create `src/app/components/user-menu.tsx`: signed-in profile dropdown.
- Create `src/app/classes/page.tsx`: public discovery page.
- Create `src/app/classes/popular-classes.tsx`: reusable class list/card rendering.
- Create `src/app/dashboard/create-classroom-form.tsx`: create-classroom form with a local server action.
- Create `src/app/dashboard/setup-checklist.tsx`: non-linear classroom readiness checklist.
- Modify `src/app/layout.tsx`: render the shared `AppHeader`.
- Modify `src/app/page.tsx`: two equal CTAs and auth-aware destinations.
- Modify `src/app/dashboard/page.tsx`: unified dashboard overview.
- Modify `src/app/dashboard/lib.ts`: stop redirecting users without classrooms to onboarding.
- Modify `src/app/dashboard/layout.tsx`: remove duplicate sign-out and keep classroom-management navigation inside the dashboard area.
- Modify `src/app/dashboard/nav-tabs.tsx`: keep classroom management links scoped to teaching pages.
- Modify `src/app/onboarding/page.tsx`: redirect anonymous users to sign-in and signed-in users to the dashboard/checklist.
- Modify `src/app/actions/classroom.ts`: use `/dashboard` as the auth return path for dashboard-created classrooms.
- Add tests in `tests/account-state.test.ts`, `tests/app-header.test.ts`, `tests/classes-page.test.ts`, `tests/dashboard-state.test.ts`, `tests/account-loader.test.ts`, and `tests/onboarding-redirect.test.ts`.

## Task 1: Account State Helpers

**Files:**
- Create: `src/lib/account-state.ts`
- Test: `tests/account-state.test.ts`

- [ ] **Step 1: Write failing tests for dashboard CTA and popularity rules**

Create `tests/account-state.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import {
  activeMembershipCount,
  dashboardCtas,
  joinedOutsideOwn,
  sortPopularClassrooms,
  type ClassroomSummary,
  type JoinedClassroomSummary,
} from '@/lib/account-state'

const owned: ClassroomSummary = {
  id: 'class-own',
  slug: 'owned',
  title: 'Owned Class',
  description: 'Owned',
  provider: 'meet',
  status: 'published',
  priceAmount: 1900,
  currency: 'usd',
  trialDays: 7,
  teacherId: 'user-1',
  activeMemberCount: 3,
}

const joined: JoinedClassroomSummary = {
  ...owned,
  id: 'class-joined',
  slug: 'joined',
  title: 'Joined Class',
  teacherId: 'teacher-2',
  membershipStatus: 'active',
}

describe('dashboardCtas', () => {
  it('shows both CTAs for a signed-in user with no classroom and no joined class', () => {
    expect(dashboardCtas({ ownedClassrooms: [], joinedClassroomsOutsideOwn: [] })).toEqual({
      showCreateClassroom: true,
      showJoinClass: true,
    })
  })

  it('shows create classroom for joined-class-only users', () => {
    expect(dashboardCtas({ ownedClassrooms: [], joinedClassroomsOutsideOwn: [joined] })).toEqual({
      showCreateClassroom: true,
      showJoinClass: false,
    })
  })

  it('shows join class for classroom-only users', () => {
    expect(dashboardCtas({ ownedClassrooms: [owned], joinedClassroomsOutsideOwn: [] })).toEqual({
      showCreateClassroom: false,
      showJoinClass: true,
    })
  })

  it('does not show either empty-state CTA when the user has both teaching and learning activity', () => {
    expect(dashboardCtas({ ownedClassrooms: [owned], joinedClassroomsOutsideOwn: [joined] })).toEqual({
      showCreateClassroom: false,
      showJoinClass: false,
    })
  })
})

describe('joinedOutsideOwn', () => {
  it('excludes a user-owned classroom from learning state decisions', () => {
    const ownMembership: JoinedClassroomSummary = {
      ...owned,
      membershipStatus: 'active',
    }

    expect(joinedOutsideOwn([ownMembership, joined], [owned])).toEqual([joined])
  })
})

describe('popular classroom sorting', () => {
  it('counts active statuses only', () => {
    expect(activeMembershipCount([
      { status: 'trialing' },
      { status: 'active' },
      { status: 'past_due' },
      { status: 'canceled' },
      { status: null },
    ])).toBe(3)
  })

  it('sorts published classes by active student count and limits to ten', () => {
    const classes = Array.from({ length: 12 }, (_, index) => ({
      ...owned,
      id: `class-${index}`,
      slug: `class-${index}`,
      title: `Class ${index}`,
      activeMemberCount: index,
    }))

    const result = sortPopularClassrooms(classes)

    expect(result).toHaveLength(10)
    expect(result.map((item) => item.activeMemberCount)).toEqual([11, 10, 9, 8, 7, 6, 5, 4, 3, 2])
  })
})
```

- [ ] **Step 2: Run the failing test**

Run: `npm test -- tests/account-state.test.ts`

Expected: FAIL because `src/lib/account-state.ts` does not exist.

- [ ] **Step 3: Implement pure helpers**

Create `src/lib/account-state.ts`:

```ts
import { ACTIVE_STATUSES } from '@/lib/unlock'

export type ClassroomSummary = {
  id: string
  slug: string
  title: string
  description: string
  provider: 'zoom' | 'meet'
  status: 'draft' | 'published'
  priceAmount: number | null
  currency: string
  trialDays: number
  teacherId: string
  activeMemberCount: number
}

export type JoinedClassroomSummary = ClassroomSummary & {
  membershipStatus: string
}

export type MembershipStatusLike = {
  status: string | null
}

export function activeMembershipCount(memberships: MembershipStatusLike[]) {
  return memberships.filter((membership) => ACTIVE_STATUSES.has(membership.status ?? '')).length
}

export function joinedOutsideOwn(
  joinedClassrooms: JoinedClassroomSummary[],
  ownedClassrooms: ClassroomSummary[],
) {
  const ownedIds = new Set(ownedClassrooms.map((classroom) => classroom.id))
  return joinedClassrooms.filter((classroom) => !ownedIds.has(classroom.id))
}

export function dashboardCtas(args: {
  ownedClassrooms: ClassroomSummary[]
  joinedClassroomsOutsideOwn: JoinedClassroomSummary[]
}) {
  const hasOwnedClassroom = args.ownedClassrooms.length > 0
  const hasJoinedClassroom = args.joinedClassroomsOutsideOwn.length > 0

  return {
    showCreateClassroom: !hasOwnedClassroom,
    showJoinClass: !hasJoinedClassroom,
  }
}

export function sortPopularClassrooms(classrooms: ClassroomSummary[], limit = 10) {
  return [...classrooms]
    .filter((classroom) => classroom.status === 'published')
    .sort((a, b) => {
      const countDiff = b.activeMemberCount - a.activeMemberCount
      if (countDiff !== 0) return countDiff
      return a.title.localeCompare(b.title)
    })
    .slice(0, limit)
}
```

- [ ] **Step 4: Run the passing test**

Run: `npm test -- tests/account-state.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

Run:

```bash
git add src/lib/account-state.ts tests/account-state.test.ts
git commit -m "feat: add unified account state helpers"
```

## Task 2: Shared Profile And Account Loader

**Files:**
- Create: `supabase/migrations/0009_profiles.sql`
- Create: `src/lib/account.ts`
- Test: `tests/account-loader.test.ts`

- [ ] **Step 1: Write failing tests for account loader mapping**

Create `tests/account-loader.test.ts`:

```ts
import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

const mocks = vi.hoisted(() => ({
  supabaseAdmin: vi.fn(),
}))

vi.mock('@/lib/supabase/admin', () => ({
  supabaseAdmin: mocks.supabaseAdmin,
}))

import { displayNameForUser, mapClassroomRow, mapJoinedClassroomRow } from '@/lib/account'

describe('displayNameForUser', () => {
  it('uses profile display name before email', () => {
    expect(displayNameForUser({ display_name: 'Ada Lovelace' }, { email: 'ada@example.com' })).toBe('Ada Lovelace')
  })

  it('falls back to email when profile name is blank', () => {
    expect(displayNameForUser({ display_name: '   ' }, { email: 'ada@example.com' })).toBe('ada@example.com')
  })
})

describe('classroom mapping', () => {
  it('maps classroom rows to summaries', () => {
    expect(mapClassroomRow({
      id: 'class-1',
      slug: 'morning-yoga',
      title: 'Morning Yoga',
      description: 'Start gently',
      provider: 'meet',
      status: 'published',
      price_amount: 1900,
      currency: 'usd',
      trial_days: 7,
      teacher_id: 'teacher-1',
      memberships: [{ status: 'active' }, { status: 'canceled' }],
    })).toMatchObject({
      id: 'class-1',
      slug: 'morning-yoga',
      priceAmount: 1900,
      teacherId: 'teacher-1',
      activeMemberCount: 1,
    })
  })

  it('maps joined membership rows through their classroom', () => {
    expect(mapJoinedClassroomRow({
      status: 'trialing',
      classrooms: {
        id: 'class-2',
        slug: 'pilates',
        title: 'Pilates',
        description: '',
        provider: 'zoom',
        status: 'published',
        price_amount: 2500,
        currency: 'usd',
        trial_days: 0,
        teacher_id: 'teacher-2',
        memberships: [{ status: 'trialing' }, { status: 'past_due' }],
      },
    })).toMatchObject({
      id: 'class-2',
      slug: 'pilates',
      membershipStatus: 'trialing',
      activeMemberCount: 2,
    })
  })
})
```

- [ ] **Step 2: Run the failing test**

Run: `npm test -- tests/account-loader.test.ts`

Expected: FAIL because `src/lib/account.ts` does not exist.

- [ ] **Step 3: Add the shared profile migration**

Create `supabase/migrations/0009_profiles.sql`:

```sql
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  email text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table profiles enable row level security;

create policy "own profile row" on profiles
  for select using (auth.uid() = id);
```

- [ ] **Step 4: Implement account server helpers**

Create `src/lib/account.ts`:

```ts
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
  if (upsertError) throw upsertError

  const { data, error } = await db.from('profiles').select('*').eq('id', user.id).single()
  if (error) throw error
  return data as ProfileRow
}

export async function loadAccountState(user: User) {
  const db = supabaseAdmin()
  const profile = await ensureProfile(user)

  const { data: ownedRows } = await db.from('classrooms')
    .select('id, slug, title, description, provider, status, price_amount, currency, trial_days, teacher_id, memberships(status)')
    .eq('teacher_id', user.id)
    .order('created_at')

  const ownedClassrooms = ((ownedRows ?? []) as ClassroomRow[]).map(mapClassroomRow)

  const { data: joinedRows } = await db.from('memberships')
    .select('status, classrooms(id, slug, title, description, provider, status, price_amount, currency, trial_days, teacher_id, memberships(status))')
    .eq('student_id', user.id)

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
  const { data } = await supabaseAdmin().from('classrooms')
    .select('id, slug, title, description, provider, status, price_amount, currency, trial_days, teacher_id, memberships(status)')
    .eq('status', 'published')

  return sortPopularClassrooms(((data ?? []) as ClassroomRow[]).map(mapClassroomRow))
}
```

- [ ] **Step 5: Run tests**

Run: `npm test -- tests/account-state.test.ts tests/account-loader.test.ts`

Expected: PASS.

- [ ] **Step 6: Commit**

Run:

```bash
git add supabase/migrations/0009_profiles.sql src/lib/account.ts tests/account-loader.test.ts
git commit -m "feat: add shared account profile loader"
```

## Task 3: Shared Header And Home CTAs

**Files:**
- Create: `src/app/components/app-header.tsx`
- Create: `src/app/components/user-menu.tsx`
- Modify: `src/app/layout.tsx`
- Modify: `src/app/page.tsx`
- Test: `tests/app-header.test.ts`

- [ ] **Step 1: Write failing header tests**

Create `tests/app-header.test.ts`:

```ts
import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  ensureProfile: vi.fn(),
}))

vi.mock('@/lib/auth', () => ({
  getUser: mocks.getUser,
}))

vi.mock('@/lib/account', () => ({
  ensureProfile: mocks.ensureProfile,
  displayNameForUser: (profile: { display_name?: string }, user: { email?: string }) =>
    profile?.display_name?.trim() || user.email || 'Zenmeet user',
}))

import { AppHeader } from '@/app/components/app-header'

function renderText(node: any): string {
  if (node == null || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(renderText).join(' ')
  return renderText(node.props?.children)
}

describe('AppHeader', () => {
  it('renders sign in for anonymous users', async () => {
    mocks.getUser.mockResolvedValue(null)

    const node = await AppHeader()

    expect(renderText(node)).toContain('Sign in')
  })

  it('renders signed-in user name and logout', async () => {
    mocks.getUser.mockResolvedValue({ id: 'user-1', email: 'ada@example.com' })
    mocks.ensureProfile.mockResolvedValue({ display_name: 'Ada' })

    const node = await AppHeader()

    expect(renderText(node)).toContain('Ada')
    expect(renderText(node)).toContain('Logout')
  })
})
```

- [ ] **Step 2: Run the failing test**

Run: `npm test -- tests/app-header.test.ts`

Expected: FAIL because the components do not exist.

- [ ] **Step 3: Implement `UserMenu`**

Create `src/app/components/user-menu.tsx`:

```tsx
export function UserMenu({ name, email }: { name: string; email?: string | null }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || 'Z'

  return (
    <details className="relative">
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-full px-2 py-1 hover:bg-neutral-100">
        <span className="grid h-8 w-8 place-items-center rounded-full bg-orange-100 text-sm font-semibold text-orange-900">
          {initials}
        </span>
        <span className="hidden text-sm font-medium sm:inline">{name}</span>
      </summary>
      <div className="absolute right-0 z-10 mt-2 w-56 rounded border bg-white p-2 shadow-sm">
        <p className="px-3 py-2 text-sm font-medium">{name}</p>
        {email && <p className="px-3 pb-2 text-xs text-neutral-500">{email}</p>}
        <form action="/auth/sign-out" method="post" className="border-t pt-2">
          <button className="w-full rounded px-3 py-2 text-left text-sm hover:bg-neutral-100">
            Logout
          </button>
        </form>
      </div>
    </details>
  )
}
```

- [ ] **Step 4: Implement `AppHeader`**

Create `src/app/components/app-header.tsx`:

```tsx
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
            <UserMenu name={profileName} email={user.email} />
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
```

- [ ] **Step 5: Add header to root layout**

Modify `src/app/layout.tsx` so the body renders `AppHeader` before `{children}`:

```tsx
import { AppHeader } from "@/app/components/app-header";
```

and:

```tsx
<body className="min-h-full flex flex-col">
  <AppHeader />
  {children}
</body>
```

- [ ] **Step 6: Update home page CTAs**

Modify `src/app/page.tsx` so it has two equal CTAs:

```tsx
<div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
  <Link href="/auth/sign-in?next=/dashboard?create=classroom" className="rounded bg-orange-800 px-8 py-3 text-white font-semibold">
    Start teaching
  </Link>
  <Link href="/auth/sign-in?next=/classes" className="rounded border border-orange-800 px-8 py-3 font-semibold text-orange-900">
    Join a class
  </Link>
</div>
```

- [ ] **Step 7: Run tests**

Run: `npm test -- tests/app-header.test.ts`

Expected: PASS.

- [ ] **Step 8: Commit**

Run:

```bash
git add src/app/components/app-header.tsx src/app/components/user-menu.tsx src/app/layout.tsx src/app/page.tsx tests/app-header.test.ts
git commit -m "feat: add shared auth-aware header"
```

## Task 4: Unified Dashboard And Checklist

**Files:**
- Create: `src/app/dashboard/create-classroom-form.tsx`
- Create: `src/app/dashboard/setup-checklist.tsx`
- Modify: `src/app/dashboard/page.tsx`
- Modify: `src/app/dashboard/lib.ts`
- Modify: `src/app/dashboard/layout.tsx`
- Modify: `src/app/dashboard/nav-tabs.tsx`
- Modify: `src/app/actions/classroom.ts`
- Test: `tests/dashboard-state.test.ts`

- [ ] **Step 1: Write failing dashboard state tests**

Create `tests/dashboard-state.test.ts`:

```ts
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
```

- [ ] **Step 2: Run the test**

Run: `npm test -- tests/dashboard-state.test.ts`

Expected: PASS if `canPublish` already behaves correctly. Keep this as a regression test for the checklist.

- [ ] **Step 3: Update dashboard loader behavior**

Modify `src/app/dashboard/lib.ts` so `loadDashboard` redirects users with no classrooms to `/dashboard` only when a classroom-specific page needs a classroom:

```ts
export async function loadDashboard(selectedId?: string) {
  const user = await requireUser('/dashboard')
  const teacher = await ensureTeacher(user.id)
  const db = supabaseAdmin()
  const { data: classrooms } = await db.from('classrooms').select('*')
    .eq('teacher_id', user.id).order('created_at')
  if (!classrooms?.length) redirect('/dashboard')
  const classroom = classrooms.find(c => c.id === selectedId) ?? classrooms[0]
  return { user, teacher, classrooms, classroom, db }
}
```

- [ ] **Step 4: Create classroom form**

Create `src/app/dashboard/create-classroom-form.tsx`:

```tsx
import { redirect } from 'next/navigation'
import { upsertClassroom } from '@/app/actions/classroom'

export function CreateClassroomForm() {
  async function create(formData: FormData) {
    'use server'
    const result = await upsertClassroom({
      title: String(formData.get('title') ?? ''),
      slug: String(formData.get('slug') ?? ''),
      description: String(formData.get('description') ?? ''),
      provider: (formData.get('provider') as 'zoom' | 'meet') ?? 'meet',
      currency: 'usd',
      trialDays: 7,
    })
    if ('error' in result && result.error) redirect('/dashboard?create=classroom&error=classroom')
    redirect(`/dashboard?c=${result.classroom.id}`)
  }

  return (
    <form action={create} className="space-y-3 rounded border p-4">
      <h2 className="text-lg font-semibold">Create classroom</h2>
      <input name="title" required placeholder="Morning Vinyasa" className="w-full rounded border px-3 py-2" />
      <div className="flex items-center gap-1 text-sm text-neutral-500">
        zenmeet.me/
        <input name="slug" placeholder="auto from title" className="min-w-0 flex-1 rounded border px-2 py-1" />
      </div>
      <textarea name="description" placeholder="What students get" className="w-full rounded border px-3 py-2" />
      <select name="provider" defaultValue="meet" className="w-full rounded border px-3 py-2">
        <option value="meet">Google Meet</option>
        <option value="zoom">Zoom</option>
      </select>
      <button className="rounded bg-orange-800 px-4 py-2 font-semibold text-white">Create classroom</button>
    </form>
  )
}
```

- [ ] **Step 5: Create setup checklist**

Create `src/app/dashboard/setup-checklist.tsx`:

```tsx
import Link from 'next/link'
import { canPublish } from '@/lib/publish'

const LABELS: Record<string, string> = {
  title: 'Add classroom title',
  price: 'Set monthly price',
  stripe: 'Connect Stripe',
  meeting_provider: 'Connect meeting provider',
  schedule: 'Add schedule',
}

export function ClassroomSetupChecklist({
  teacher,
  classroom,
  scheduleCount,
}: {
  teacher: any
  classroom: any
  scheduleCount: number
}) {
  const check = canPublish({ teacher, classroom, scheduleCount })
  const missing = new Set(check.ok ? [] : check.missing)

  return (
    <section className="rounded border p-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold">Classroom setup</h2>
          <p className="text-sm text-neutral-600">Complete these in any order.</p>
        </div>
        {check.ok ? (
          <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-800">Ready to publish</span>
        ) : (
          <span className="rounded-full bg-orange-50 px-3 py-1 text-xs font-semibold text-orange-900">{check.missing.length} missing</span>
        )}
      </div>
      <ul className="mt-4 divide-y">
        {Object.entries(LABELS).map(([key, label]) => (
          <li key={key} className="flex items-center justify-between py-2 text-sm">
            <span>{label}</span>
            {missing.has(key) ? (
              <Link href={key === 'schedule' ? '/dashboard/schedule' : '/dashboard'} className="underline">Complete</Link>
            ) : (
              <span className="text-green-700">Complete</span>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
```

- [ ] **Step 6: Replace dashboard page with unified overview**

Replace `src/app/dashboard/page.tsx` with:

```tsx
import Link from 'next/link'
import { requireUser, ensureTeacher } from '@/lib/auth'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { loadAccountState } from '@/lib/account'
import { dashboardCtas } from '@/lib/account-state'
import { canPublish } from '@/lib/publish'
import { CreateClassroomForm } from './create-classroom-form'
import { ClassroomSetupChecklist } from './setup-checklist'

export const dynamic = 'force-dynamic'

export default async function Dashboard({
  searchParams,
}: {
  searchParams: Promise<{ create?: string; error?: string }>
}) {
  const { create, error } = await searchParams
  const user = await requireUser('/dashboard')
  const teacher = await ensureTeacher(user.id)
  const account = await loadAccountState(user)
  const ctas = dashboardCtas({
    ownedClassrooms: account.ownedClassrooms,
    joinedClassroomsOutsideOwn: account.joinedClassroomsOutsideOwn,
  })
  const showCreateForm = create === 'classroom' || (ctas.showCreateClassroom && account.ownedClassrooms.length === 0)

  const db = supabaseAdmin()
  const firstClassroom = account.ownedClassrooms[0] ?? null
  let scheduleCount = 0
  if (firstClassroom) {
    const { count } = await db.from('class_schedules')
      .select('*', { count: 'exact', head: true })
      .eq('classroom_id', firstClassroom.id)
    scheduleCount = count ?? 0
  }

  return (
    <main className="space-y-8">
      <div>
        <p className="font-mono text-xs uppercase tracking-widest text-neutral-500">
          Dashboard
        </p>
        <h1 className="mt-2 text-3xl font-bold">Welcome, {account.profileName}</h1>
      </div>

      {error === 'classroom' && (
        <div className="rounded bg-red-50 p-3 text-sm text-red-800">
          Could not create that classroom. Check the title and URL, then try again.
        </div>
      )}

      {ctas.showCreateClassroom && ctas.showJoinClass && (
        <section className="grid gap-4 sm:grid-cols-2">
          <Link href="/dashboard?create=classroom" className="rounded border p-5 hover:bg-neutral-50">
            <h2 className="font-semibold">Create classroom</h2>
            <p className="mt-1 text-sm text-neutral-600">Set up your teaching space.</p>
          </Link>
          <Link href="/classes" className="rounded border p-5 hover:bg-neutral-50">
            <h2 className="font-semibold">Join a class</h2>
            <p className="mt-1 text-sm text-neutral-600">Discover active classrooms.</p>
          </Link>
        </section>
      )}

      {showCreateForm && <CreateClassroomForm />}

      {account.ownedClassrooms.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-xl font-semibold">Teaching</h2>
            {ctas.showJoinClass && (
              <Link href="/classes" className="text-sm font-semibold text-orange-900 underline">
                Join a class
              </Link>
            )}
          </div>
          <div className="grid gap-3">
            {account.ownedClassrooms.map((classroom) => (
              <div key={classroom.id} className="rounded border p-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="font-semibold">{classroom.title}</h3>
                    <Link href={`/${classroom.slug}`} className="text-sm text-orange-900 underline">
                      zenmeet.me/{classroom.slug}
                    </Link>
                  </div>
                  <span className="rounded-full border px-3 py-1 text-xs">{classroom.status}</span>
                </div>
              </div>
            ))}
          </div>
          {firstClassroom && (
            <ClassroomSetupChecklist
              teacher={teacher}
              classroom={{
                title: firstClassroom.title,
                price_amount: firstClassroom.priceAmount,
                provider: firstClassroom.provider,
              }}
              scheduleCount={scheduleCount}
            />
          )}
        </section>
      )}

      {account.joinedClassroomsOutsideOwn.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-xl font-semibold">Learning</h2>
            {ctas.showCreateClassroom && (
              <Link href="/dashboard?create=classroom" className="text-sm font-semibold text-orange-900 underline">
                Create classroom
              </Link>
            )}
          </div>
          <div className="grid gap-3">
            {account.joinedClassroomsOutsideOwn.map((classroom) => (
              <Link key={classroom.id} href={`/my/${classroom.slug}`} className="rounded border p-4 hover:bg-neutral-50">
                <h3 className="font-semibold">{classroom.title}</h3>
                <p className="mt-1 text-sm text-neutral-600">{classroom.membershipStatus}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {account.ownedClassrooms.length > 0 && canPublish({
        teacher,
        classroom: {
          title: account.ownedClassrooms[0].title,
          price_amount: account.ownedClassrooms[0].priceAmount,
          provider: account.ownedClassrooms[0].provider,
        },
        scheduleCount,
      }).ok && (
        <p className="text-sm text-green-700">Your classroom is ready to publish from the Classroom tab.</p>
      )}
    </main>
  )
}
```

- [ ] **Step 7: Simplify dashboard layout**

Modify `src/app/dashboard/layout.tsx` to remove the duplicate sign-out form because `AppHeader` owns sign-out. Keep side navigation focused on classroom management:

```tsx
<div className="mx-auto flex max-w-5xl gap-8 px-6 py-8">
  <nav className="w-44 shrink-0 space-y-1">
    <Suspense fallback={null}>
      <NavTabs />
    </Suspense>
  </nav>
  <section className="min-w-0 flex-1">{children}</section>
</div>
```

- [ ] **Step 8: Keep classroom actions auth-returning to dashboard**

Modify `src/app/actions/classroom.ts` so `upsertClassroom` calls `requireUser('/dashboard')` instead of `requireUser('/onboarding')`.

- [ ] **Step 9: Run tests**

Run: `npm test -- tests/dashboard-state.test.ts tests/account-state.test.ts tests/account-loader.test.ts`

Expected: PASS.

- [ ] **Step 10: Commit**

Run:

```bash
git add src/app/dashboard src/app/actions/classroom.ts tests/dashboard-state.test.ts
git commit -m "feat: unify signed-in dashboard"
```

## Task 5: Class Discovery

**Files:**
- Create: `src/app/classes/page.tsx`
- Create: `src/app/classes/popular-classes.tsx`
- Test: `tests/classes-page.test.ts`

- [ ] **Step 1: Write failing rendering test**

Create `tests/classes-page.test.ts`:

```ts
import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

const mocks = vi.hoisted(() => ({
  loadPopularClassrooms: vi.fn(),
  getUser: vi.fn(),
}))

vi.mock('@/lib/account', () => ({
  loadPopularClassrooms: mocks.loadPopularClassrooms,
}))

vi.mock('@/lib/auth', () => ({
  getUser: mocks.getUser,
}))

import ClassesPage from '@/app/classes/page'

function renderText(node: any): string {
  if (node == null || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(renderText).join(' ')
  return renderText(node.props?.children)
}

describe('/classes', () => {
  it('renders popular published classes', async () => {
    mocks.getUser.mockResolvedValue({ id: 'user-1' })
    mocks.loadPopularClassrooms.mockResolvedValue([{
      id: 'class-1',
      slug: 'yoga',
      title: 'Morning Yoga',
      description: 'Start gently',
      provider: 'meet',
      status: 'published',
      priceAmount: 1900,
      currency: 'usd',
      trialDays: 7,
      teacherId: 'teacher-1',
      activeMemberCount: 4,
    }])

    const text = renderText(await ClassesPage())

    expect(text).toContain('Popular classes')
    expect(text).toContain('Morning Yoga')
    expect(text).toContain('4 students')
    expect(text).toContain('Create classroom')
  })

  it('renders an empty state when no classes are published', async () => {
    mocks.getUser.mockResolvedValue(null)
    mocks.loadPopularClassrooms.mockResolvedValue([])

    const text = renderText(await ClassesPage())

    expect(text).toContain('No public classes yet')
    expect(text).toContain('Sign in')
  })
})
```

- [ ] **Step 2: Run the failing test**

Run: `npm test -- tests/classes-page.test.ts`

Expected: FAIL because the route does not exist.

- [ ] **Step 3: Create popular classes component**

Create `src/app/classes/popular-classes.tsx`:

```tsx
import Link from 'next/link'
import type { ClassroomSummary } from '@/lib/account-state'

export function PopularClasses({ classes }: { classes: ClassroomSummary[] }) {
  if (classes.length === 0) {
    return (
      <div className="rounded border border-dashed p-6 text-center">
        <h2 className="font-semibold">No public classes yet</h2>
        <p className="mt-1 text-sm text-neutral-600">The first published classrooms will appear here.</p>
      </div>
    )
  }

  return (
    <div className="grid gap-3">
      {classes.map((classroom) => (
        <Link key={classroom.id} href={`/${classroom.slug}`} className="rounded border p-4 hover:bg-neutral-50">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-semibold">{classroom.title}</h2>
              <p className="mt-1 line-clamp-2 text-sm text-neutral-600">{classroom.description}</p>
            </div>
            <span className="shrink-0 rounded-full bg-orange-50 px-3 py-1 text-xs font-semibold text-orange-900">
              {classroom.activeMemberCount} {classroom.activeMemberCount === 1 ? 'student' : 'students'}
            </span>
          </div>
        </Link>
      ))}
    </div>
  )
}
```

- [ ] **Step 4: Create discovery page**

Create `src/app/classes/page.tsx`:

```tsx
import Link from 'next/link'
import { getUser } from '@/lib/auth'
import { loadPopularClassrooms } from '@/lib/account'
import { PopularClasses } from './popular-classes'

export const dynamic = 'force-dynamic'

export default async function ClassesPage() {
  const [user, classes] = await Promise.all([getUser(), loadPopularClassrooms()])

  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-12">
      <div className="mb-8 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Popular classes</h1>
          <p className="mt-2 text-neutral-600">Explore the most active classrooms on Zenmeet.</p>
        </div>
        {user ? (
          <Link href="/dashboard?create=classroom" className="rounded border border-orange-800 px-4 py-2 text-sm font-semibold text-orange-900">
            Create classroom
          </Link>
        ) : (
          <Link href="/auth/sign-in?next=/classes" className="rounded bg-orange-800 px-4 py-2 text-sm font-semibold text-white">
            Sign in
          </Link>
        )}
      </div>
      <PopularClasses classes={classes} />
    </main>
  )
}
```

- [ ] **Step 5: Run tests**

Run: `npm test -- tests/classes-page.test.ts tests/account-state.test.ts`

Expected: PASS.

- [ ] **Step 6: Commit**

Run:

```bash
git add src/app/classes tests/classes-page.test.ts
git commit -m "feat: add class discovery page"
```

## Task 6: Legacy Onboarding Redirects And Final Verification

**Files:**
- Modify: `src/app/onboarding/page.tsx`
- Test: `tests/onboarding-redirect.test.ts`

- [ ] **Step 1: Write failing onboarding redirect tests**

Create `tests/onboarding-redirect.test.ts`:

```ts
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
```

- [ ] **Step 2: Run the failing test**

Run: `npm test -- tests/onboarding-redirect.test.ts`

Expected: FAIL because `/onboarding` still renders the wizard.

- [ ] **Step 3: Replace onboarding page with compatibility redirects**

Replace `src/app/onboarding/page.tsx` with:

```tsx
import { redirect } from 'next/navigation'
import { getUser } from '@/lib/auth'

export default async function Onboarding() {
  const user = await getUser()
  if (!user) redirect('/auth/sign-in?next=%2Fdashboard%3Fcreate%3Dclassroom')
  redirect('/dashboard?create=classroom')
}
```

- [ ] **Step 4: Run focused tests**

Run:

```bash
npm test -- tests/onboarding-redirect.test.ts tests/onboarding-default-step.test.ts tests/app-header.test.ts tests/classes-page.test.ts tests/dashboard-state.test.ts tests/account-state.test.ts tests/account-loader.test.ts
```

Expected: PASS.

- [ ] **Step 5: Run full verification**

Run:

```bash
npm test
npm run lint
npm run build
```

Expected: all commands pass.

- [ ] **Step 6: Commit**

Run:

```bash
git add src/app/onboarding/page.tsx tests/onboarding-redirect.test.ts
git commit -m "fix: redirect legacy onboarding to unified dashboard"
```
