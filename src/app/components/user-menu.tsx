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
