#!/usr/bin/env node
/**
 * Write `../akita-plugin/index.ts`, the `@akita-protocol/plugin` root module, from the package's
 * module files (scripts/lib/plugin-index.ts explains why it is generated). `tests/plugin-index.test.ts`
 * fails the build on drift. Run it after scripts/sync-akita-plugin-principal.ts.
 *
 *   npx tsx scripts/sync-akita-plugin-index.ts          # write index.ts
 *   npx tsx scripts/sync-akita-plugin-index.ts --check  # exit 1 if index.ts differs
 */
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { buildPluginIndex, PLUGIN_DIR, PLUGIN_INDEX, PLUGIN_MODULES } from './lib/plugin-index'

const sources = Object.fromEntries(PLUGIN_MODULES.map((f) => [f, readFileSync(path.join(PLUGIN_DIR, f), 'utf8')]))
const expected = buildPluginIndex(sources)
let current: string | undefined
try {
  current = readFileSync(PLUGIN_INDEX, 'utf8')
} catch {
  current = undefined
}
const inSync = current === expected

if (process.argv.includes('--check')) {
  if (!inSync) {
    console.error(`${PLUGIN_INDEX} is out of date; run scripts/sync-akita-plugin-index.ts`)
    process.exit(1)
  }
  console.log('akita-plugin/index.ts is in sync')
} else if (inSync) {
  console.log('akita-plugin/index.ts already in sync')
} else {
  writeFileSync(PLUGIN_INDEX, expected)
  console.log(`Wrote ${path.relative(process.cwd(), PLUGIN_INDEX)} from ${PLUGIN_MODULES.join(', ')}`)
}
