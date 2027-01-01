import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, expect, test } from 'vitest'
import { buildPluginIndex, exportedNames, PLUGIN_DIR, PLUGIN_INDEX, PLUGIN_MODULES } from '../scripts/lib/plugin-index'

/**
 * `@akita-protocol/plugin`'s root module is generated from its module files, because puya-ts cannot
 * compile `export … from`. Fix drift with `npx tsx scripts/sync-akita-plugin-index.ts`.
 */
const read = (file: string) => readFileSync(path.join(PLUGIN_DIR, file), 'utf8')
const sources = Object.fromEntries(PLUGIN_MODULES.map((f) => [f, read(f)]))

describe('@akita-protocol/plugin root module', () => {
  test('index.ts is the generated bundle of the module files', () => {
    expect(readFileSync(PLUGIN_INDEX, 'utf8')).toBe(buildPluginIndex(sources))
  })

  test('the package directory has no module the bundle leaves out', () => {
    const modules = execFileSync('git', ['ls-files', '*.ts'], { cwd: PLUGIN_DIR, encoding: 'utf8' })
      .split('\n')
      .filter((f) => f && f !== 'index.ts')
    expect(modules.sort()).toEqual([...PLUGIN_MODULES].sort())
  })

  test('the root exports exactly what the module files export', () => {
    const fromModules = PLUGIN_MODULES.flatMap((f) => exportedNames(sources[f]))
    expect(exportedNames(readFileSync(PLUGIN_INDEX, 'utf8')).sort()).toEqual(fromModules.sort())
  })

  test('the generator refuses what it cannot bundle faithfully', () => {
    const ok = { ...sources }
    expect(() => buildPluginIndex({ ...ok, 'types.ts': `${ok['types.ts']}\nexport { Arc58Accounts as A }\n` })).toThrow(/puya-ts cannot compile/)
    expect(() => buildPluginIndex({ ...ok, 'types.ts': `${ok['types.ts']}\nexport const ARC58_REFERRER_KEY = 'x'\n` })).toThrow(/declared in both/)
    expect(() => buildPluginIndex({ ...ok, 'constants.ts': `import { nope } from './types'\n${ok['constants.ts']}` })).toThrow(/no earlier module exports/)
  })

  test('puya-ts compiles a contract that imports from the package root', () => {
    const out = mkdtempSync(path.join(tmpdir(), 'plugin-root-import-'))
    try {
      execFileSync('npx', ['puya-ts', 'tests/fixtures/plugin-root-import', '--out-dir', out], {
        cwd: path.resolve(__dirname, '..'),
        encoding: 'utf8',
        stdio: 'pipe',
      })
      expect(existsSync(path.join(out, 'RootImportPlugin.arc56.json'))).toBe(true)
    } finally {
      rmSync(out, { recursive: true, force: true })
    }
  })
})
