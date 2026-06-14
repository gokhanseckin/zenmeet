import Link from 'next/link'
import { redirect } from 'next/navigation'
import { publishClassroom } from '@/app/actions/classroom'
import { canPublish, type PublishCheckInput } from '@/lib/publish'

type ChecklistClassroom = PublishCheckInput['classroom'] & {
  id: string
}

type ChecklistItem = {
  key: string
  label: string
  href: string
}

export function ClassroomSetupChecklist({
  teacher,
  classroom,
  scheduleCount,
}: {
  teacher: PublishCheckInput['teacher']
  classroom: ChecklistClassroom
  scheduleCount: number
}) {
  const check = canPublish({ teacher, classroom, scheduleCount })
  const missing = new Set(check.missing)
  const classroomParam = encodeURIComponent(classroom.id)
  const dashboardHref = `/dashboard?c=${classroomParam}`
  const scheduleHref = `/dashboard/schedule?c=${classroomParam}`
  const items: ChecklistItem[] = [
    { key: 'title', label: 'Add classroom title', href: dashboardHref },
    { key: 'price', label: 'Set monthly price', href: dashboardHref },
    { key: 'stripe', label: 'Connect Stripe', href: dashboardHref },
    { key: 'meeting_provider', label: 'Connect meeting provider', href: dashboardHref },
    { key: 'schedule', label: 'Add schedule', href: scheduleHref },
  ]

  async function publish() {
    'use server'

    const result = await publishClassroom(classroom.id)
    if ('error' in result && result.error) redirect(`${dashboardHref}&error=publish`)
    redirect(dashboardHref)
  }

  return (
    <div className="rounded border p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Setup checklist</h2>
          <p className="text-sm text-neutral-600">
            {check.ok ? 'Ready to publish.' : `${check.missing.length} item${check.missing.length === 1 ? '' : 's'} left before publishing.`}
          </p>
        </div>
        <span className={`rounded px-2 py-1 text-xs font-semibold ${check.ok ? 'bg-green-50 text-green-700' : 'bg-orange-50 text-orange-800'}`}>
          {check.ok ? 'Complete' : 'Draft'}
        </span>
      </div>
      <ul className="mt-4 divide-y">
        {items.map((item) => {
          const complete = !missing.has(item.key)
          return (
            <li key={item.key} className="flex items-center justify-between gap-3 py-3 text-sm">
              <span className={complete ? 'text-neutral-500 line-through' : 'font-medium text-neutral-950'}>
                {item.label}
              </span>
              <Link className={complete ? 'text-green-700' : 'text-orange-800 underline'} href={item.href}>
                {complete ? 'Complete' : 'Fix'}
              </Link>
            </li>
          )
        })}
      </ul>
      {check.ok && (
        <form action={publish} className="mt-4">
          <button className="rounded bg-orange-800 px-4 py-2 font-semibold text-white">Publish now</button>
        </form>
      )}
    </div>
  )
}
