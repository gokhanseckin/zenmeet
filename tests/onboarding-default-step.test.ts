import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { describe, it, expect } from 'vitest'

// Legacy DB default retained as a migration guard for old teacher rows.
// Keep this aligned with STEPS in src/app/actions/teacher.ts.
const FIRST_ONBOARDING_STEP = 'account'

/**
 * Regression guard for legacy onboarding data: historical teacher rows were
 * created by ensureTeacher() with only { id }, so they inherited the DB default
 * for onboarding_step. If that default drifts from the account step, old data
 * and migrations can skip the form that collected display_name/timezone.
 */
describe('teachers.onboarding_step default', () => {
  it('equals the first onboarding step so new teachers see the account form', () => {
    const dir = path.join(__dirname, '..', 'supabase', 'migrations')
    const files = readdirSync(dir)
      .filter((f) => f.endsWith('.sql'))
      .sort()

    let effectiveDefault: string | null = null
    for (const file of files) {
      const sql = readFileSync(path.join(dir, file), 'utf8')
      // CREATE TABLE column default
      const created = sql.match(
        /onboarding_step\s+text\s+not\s+null\s+default\s+'([^']*)'/i,
      )
      if (created) effectiveDefault = created[1]
      // Later ALTER ... SET DEFAULT overrides
      const altered = [
        ...sql.matchAll(
          /alter\s+column\s+onboarding_step\s+set\s+default\s+'([^']*)'/gi,
        ),
      ]
      if (altered.length) effectiveDefault = altered[altered.length - 1][1]
    }

    expect(effectiveDefault).toBe(FIRST_ONBOARDING_STEP)
  })
})
