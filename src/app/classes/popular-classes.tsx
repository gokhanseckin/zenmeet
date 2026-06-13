import Link from 'next/link'
import type { ClassroomSummary } from '@/lib/account-state'

export function PopularClasses({ classes }: { classes: ClassroomSummary[] }) {
  if (classes.length === 0) {
    return (
      <section className="rounded border border-dashed p-6">
        <h2 className="text-xl font-semibold">No public classes yet</h2>
        <p className="mt-2 text-sm text-neutral-600">
          The first published classrooms will appear here.
        </p>
      </section>
    )
  }

  return (
    <section className="grid gap-3">
      {classes.map((classroom) => {
        const studentCount = `${classroom.activeMemberCount} student${classroom.activeMemberCount === 1 ? '' : 's'}`

        return (
          <Link
            key={classroom.id}
            href={`/${classroom.slug}`}
            className="rounded border p-4 hover:border-orange-800"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-semibold">{classroom.title}</h2>
                <p className="mt-1 text-sm text-neutral-600">{classroom.description}</p>
              </div>
              <span className="rounded bg-neutral-100 px-2 py-1 text-xs font-semibold text-neutral-700">
                {studentCount}
              </span>
            </div>
          </Link>
        )
      })}
    </section>
  )
}
