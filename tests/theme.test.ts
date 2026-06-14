import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const css = readFileSync(join(process.cwd(), 'src/app/globals.css'), 'utf8')

describe('global theme', () => {
  it('does not partially auto-switch the app into dark mode', () => {
    expect(css).not.toContain('prefers-color-scheme: dark')
  })
})
