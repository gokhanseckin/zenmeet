import Link from 'next/link'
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
  const scheduleHref = `/dashboard/schedule?c=${classroom.id}`
  const items: ChecklistItem[] = [
    { key: 'title', label: 'Add classroom title', href: '/dashboard' },
    { key: 'price', label: 'Set monthly price', href: '/dashboard' },
    { key: 'stripe', label: 'Connect Stripe', href: '/dashboard' },
    { key: 'meeting_provider', label: 'Connect meeting provider', href: '/dashboard' },
    { key: 'schedule', label: 'Add schedule', href: scheduleHref },
  ]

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
    </div>
  )
}
