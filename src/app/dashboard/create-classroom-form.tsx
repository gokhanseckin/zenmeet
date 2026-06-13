import { redirect } from 'next/navigation'
import { upsertClassroom } from '@/app/actions/classroom'

export function CreateClassroomForm({ error }: { error?: string }) {
  async function createClassroom(formData: FormData) {
    'use server'

    const provider = formData.get('provider') === 'zoom' ? 'zoom' : 'meet'
    const result = await upsertClassroom({
      title: String(formData.get('title') ?? ''),
      slug: String(formData.get('slug') ?? ''),
      description: String(formData.get('description') ?? ''),
      provider,
    })

    if ('error' in result && result.error) {
      redirect('/dashboard?create=classroom&error=classroom')
    }

    redirect(`/dashboard?c=${result.classroom.id}`)
  }

  return (
    <form action={createClassroom} className="space-y-4 rounded border p-4">
      <div>
        <h2 className="text-lg font-semibold">Create classroom</h2>
        <p className="text-sm text-neutral-600">Start with the basics. You can add price, schedule, and connections next.</p>
      </div>
      {error === 'classroom' && (
        <div className="rounded bg-red-50 p-3 text-sm text-red-800">
          Couldn&apos;t create that classroom. Check the title and URL, then try again.
        </div>
      )}
      <label className="block text-sm font-medium">
        Title
        <input
          name="title"
          required
          maxLength={120}
          placeholder="Morning Vinyasa"
          className="mt-1 w-full rounded border px-3 py-2 font-normal"
        />
      </label>
      <label className="block text-sm font-medium">
        Public URL
        <span className="mt-1 flex items-center gap-1 font-normal text-neutral-500">
          zenmeet.me/
          <input
            name="slug"
            placeholder="auto from title"
            className="min-w-0 flex-1 rounded border px-2 py-1 text-neutral-950"
          />
        </span>
      </label>
      <label className="block text-sm font-medium">
        Description
        <textarea
          name="description"
          maxLength={2000}
          placeholder="What students get"
          className="mt-1 min-h-24 w-full rounded border px-3 py-2 font-normal"
        />
      </label>
      <label className="block text-sm font-medium">
        Meeting provider
        <select name="provider" defaultValue="meet" className="mt-1 w-full rounded border px-3 py-2 font-normal">
          <option value="meet">Google Meet</option>
          <option value="zoom">Zoom</option>
        </select>
      </label>
      <button className="rounded bg-orange-800 px-4 py-2 font-semibold text-white">Create classroom</button>
    </form>
  )
}
