# Zenmeet Unified Dashboard And Onboarding Design

Date: 2026-06-13

## Goal

Zenmeet should treat every signed-in person as one unified user who can both teach and learn. The product should not ask users to choose a user type, switch roles, or re-login to move between teaching and joining classes.

The launch experience should replace the current teacher-first entry flow with:

- a shared account/profile foundation
- a unified signed-in dashboard
- a non-linear classroom setup checklist
- a class discovery page showing the top 10 published classes by active student count
- a consistent auth-aware header

## Current Context

The existing app already has a data model that can support one account acting in both roles:

- `teachers.id` references the Supabase auth user.
- `students.id` references the same Supabase auth user.
- `classrooms.teacher_id` identifies owned classrooms.
- `memberships.student_id` identifies joined classrooms.

The current user experience is still teacher-shaped:

- the home page has only one primary CTA, `Start teaching`
- `/dashboard` assumes teacher context and redirects users without classrooms into `/onboarding`
- `/onboarding` is a linear teacher wizard with persisted `teachers.onboarding_step`
- old or explicit step URLs such as `/onboarding?step=schedule` can make the flow feel like the user has reached a later step without clear login/profile context
- there is no reusable top-right signed-in profile control

## Product Model

There are no user types in the UI. Every account can have teaching capability, learning capability, both, or neither.

Behind the scenes, existing `teachers` and `students` rows can remain as capability records. They should not be exposed as account types. A user can create a classroom anytime and join another classroom anytime.

Basic account/profile creation is separate from classroom creation. The UI may make the first-run flow feel seamless, but the concepts stay separate:

- Shared account/profile: common fields such as name and email, used by both teaching and learning.
- Classroom setup: optional teaching capability.
- Class joining: optional learning capability.

Introduce a shared profile record keyed by the Supabase auth user id if no suitable shared table already exists. Classroom setup should read this profile for common identity display and should not require a classroom before those fields can be saved.

## Home And Header

The home page should show two equal primary choices:

- `Start teaching`
- `Join a class`

The top-right header should always be auth-aware:

- anonymous users see `Sign in`
- signed-in users see a classic profile image or initials, display name or email fallback, and a dropdown with `Logout`

CTA routing:

- anonymous `Start teaching` sends the user through sign-in, preserving intent, then lands on the unified dashboard in the create-classroom state
- anonymous `Join a class` sends the user through sign-in, preserving intent, then lands on `/classes`
- signed-in `Start teaching` goes directly to the unified dashboard create-classroom state
- signed-in `Join a class` goes directly to `/classes`

## Unified Dashboard

`/dashboard` becomes the signed-in app home for everyone. It should never redirect a user to teacher onboarding merely because they have no classroom.

On each dashboard request, derive account state from the current auth user:

- `profile`: shared profile fields keyed by the auth user id
- `profileName`: shared profile display name, falling back to auth email
- `ownedClassrooms`: classrooms where `teacher_id = user.id`
- `joinedClassrooms`: memberships where `student_id = user.id`
- `joinedClassroomsOutsideOwn`: joined classrooms excluding classrooms owned by the same user
- `popularClassrooms`: top 10 published classrooms by active membership count, used for discovery surfaces

Dashboard states:

- no classroom and no joined class: show `Create classroom` and `Join a class` equally
- joined a class but no classroom: show joined classes plus `Create classroom`
- has a classroom but has not joined any classroom outside their own: show teaching area plus `Join a class`
- has both owned classrooms and joined classes outside their own: show both teaching and learning areas

The dashboard may show a user's own classroom in teaching panels. A user's own classroom must not count as a joined class for deciding whether to show the learning CTA.

## Classroom Setup

Classroom creation should be decoupled from basic account/profile creation.

Teacher setup becomes a non-linear checklist rather than a forced wizard. A user can complete classroom requirements in any order:

- classroom title and slug
- description
- meeting provider connection
- Stripe connection
- price and trial settings
- schedule

The UI should show:

- completed checklist items
- missing checklist items
- edit links for each item
- a `Publish` action once prerequisites are satisfied

The existing onboarding route can be retired or converted into redirects into the dashboard/checklist experience. It should no longer be the main mental model or the primary target of the home page CTA.

If legacy teacher progress exists in `teachers.onboarding_step`, the new dashboard should translate setup state from real data instead of trusting the old step field. For example, a saved `schedule` step should not imply the classroom is ready unless the classroom, payment, provider, price, and schedule prerequisites are actually present.

## Class Discovery

Add `/classes` as the discovery page for `Join a class`.

Launch behavior:

- show the top 10 published classes sorted by active student count
- link each class card to its public classroom page, where the existing join/checkout flow continues
- if fewer than 10 published classes exist, show all available published classes
- if none exist, show an empty state
- for signed-in users, keep `Create classroom` available from the discovery page

Search is intentionally out of scope for this launch pass. The page should be structured so a search box can be added later without changing the route's purpose.

Popularity should count active membership statuses only, excluding canceled memberships.

## Auth And Onboarding Bug Fixes

Every protected app page should resolve auth first and present a clear state:

- anonymous users see `Sign in`
- signed-in users see the profile dropdown

Stale URLs such as `/onboarding?step=schedule` must not bypass auth or make anonymous users feel partially inside a setup flow.

The likely causes to address during implementation are:

- home CTA targeting `/onboarding` directly
- onboarding accepting explicit `step` query params
- persisted legacy `teachers.onboarding_step` values
- no shared app header on onboarding/dashboard surfaces

The fix is not to special-case only step 5. The fix is to make the app's signed-in state and setup state explicit everywhere.

## Components And Boundaries

Recommended components/helpers:

- `AppHeader`: server-rendered auth-aware header for public and app pages where appropriate
- `UserMenu`: signed-in profile image or initials, name/email, and logout dropdown
- `loadAccountState`: server helper that returns profile, owned classrooms, joined classrooms, and relevant counts for a user
- `DashboardOverview`: unified dashboard landing page
- `TeachingPanel`: owned classroom summary and create-classroom CTA
- `LearningPanel`: joined class summary and join-class CTA
- `ClassroomSetupChecklist`: non-linear setup checklist based on real classroom/provider/payment/schedule data
- `PopularClasses`: reusable list/card component for discovery

These pieces should keep data fetching and UI state rules centralized. Individual pages should not each reinvent the teacher/student branching logic.

## Error And Empty States

Dashboard:

- if account profile is incomplete, prompt for common profile fields without blocking class discovery
- if no owned classrooms and no joined classes, show both CTAs equally
- if loading derived classroom state fails, show a generic retry/error state without implying the user has a role problem

Discovery:

- if there are no published classes, show an empty state
- signed-in users should still see `Create classroom`
- anonymous users should still see `Sign in`

Classroom setup:

- failed publish should show the exact missing requirements
- OAuth/payment connection errors should keep the user on the checklist and mark the relevant item incomplete
- legacy onboarding URLs should either redirect to sign-in or to the unified dashboard/checklist after auth

## Testing

Add focused coverage for:

- anonymous header renders `Sign in`
- signed-in header renders profile name/email and logout
- empty signed-in dashboard shows both `Create classroom` and `Join a class`
- classroom-only dashboard shows `Join a class`
- joined-class-only dashboard shows `Create classroom`
- a user-owned classroom does not count as a joined class for dashboard CTA decisions
- discovery sorts published classes by active membership count
- discovery excludes canceled memberships from popularity
- discovery handles fewer than 10 published classes
- `/onboarding?step=schedule` while anonymous redirects to sign-in
- signed-in legacy onboarding URLs do not blindly trust `teachers.onboarding_step`

## Out Of Scope

- search on the discovery page
- full redesign of classroom management pages beyond what is needed for the checklist
- removing existing teacher/student tables
- changing the existing Stripe checkout and public classroom join flow
- multi-classroom analytics or recommendations
