import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const root = fileURLToPath(new URL('../..', import.meta.url))
const CHECK = join(root, 'vba', 'check-vba.mjs')

/** Run the checker; returns { status, output } (never throws). */
function runCheck(files: string[]): { status: number; output: string } {
  try {
    const out = execFileSync('node', [CHECK, ...files], { cwd: root, encoding: 'utf8' })
    return { status: 0, output: out }
  } catch (err) {
    const e = err as { status?: number; stdout?: string; stderr?: string }
    return { status: e.status ?? 1, output: `${e.stdout ?? ''}${e.stderr ?? ''}` }
  }
}

describe('VBA syntax check (tree-sitter)', () => {
  it('accepts the five macro modules', () => {
    const files = ['bom.vba', 'handlers.vba', 'ui.vba', 'prep.vba', 'hypercmp.vba']
      .map(f => join(root, 'vba', f))
    const res = runCheck(files)
    expect(res.status).toBe(0)
    for (const f of files) expect(res.output).toContain(`${f}: OK`)
  })

  it('rejects a deliberately broken module and reports the location', () => {
    const dir = mkdtempSync(join(tmpdir(), 'vba-check-'))
    try {
      const broken = join(dir, 'broken.vba')
      copyFileSync(join(root, 'vba', 'bom.vba'), broken)
      const src = readFileSync(broken, 'utf8').replace(
        'Set newTab = ThisWorkbook.Worksheets(tabName)',
        'Set newTab ThisWorkbook.Worksheets(tabName)',
      )
      writeFileSync(broken, src)

      const res = runCheck([broken])
      expect(res.status).toBe(1)
      expect(res.output).toContain('ERROR')
      expect(res.output).toContain('broken.vba')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
