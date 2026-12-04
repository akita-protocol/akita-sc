import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import { describe, expect, test } from 'vitest'

// Contracts are Algorand TypeScript only. A contract source imports the language, this workspace's
// plugin package and polytype (`classes(...)`, for a contract with more than one base), and nothing
// else: whatever a contract imports is compiled into it, so a new package here is a new thing to
// audit. To allow one, add it to `allowed` in the same change that first imports it.
const allowed = [
  /^@algorandfoundation\/algorand-typescript(\/(arc4|op))?$/,
  /^@akita-protocol\/plugin(\/functions)?$/,
  /^polytype$/,
]

const roots = [path.resolve(__dirname, '../smart_contracts'), path.resolve(__dirname, '../../akita-plugin')]
const foreignImports: string[] = []
const foreignSources: string[] = []

function visitDirectory(root: string, directory: string): void {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name)
    if (entry.isDirectory()) {
      if (entry.name !== 'artifacts' && entry.name !== 'node_modules') visitDirectory(root, file)
    } else if (/\.(teal|py)$/.test(entry.name)) {
      foreignSources.push(path.relative(root, file))
    } else if (entry.name.endsWith('.algo.ts')) {
      const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true)
      for (const statement of source.statements) {
        if (!ts.isImportDeclaration(statement) && !ts.isExportDeclaration(statement)) continue
        const specifier = statement.moduleSpecifier
        if (!specifier || !ts.isStringLiteral(specifier) || specifier.text.startsWith('.')) continue
        if (!allowed.some((pattern) => pattern.test(specifier.text))) {
          foreignImports.push(`${path.relative(root, file)}: ${specifier.text}`)
        }
      }
    }
  }
}

for (const root of roots) visitDirectory(root, root)

describe('contract sources', () => {
  test('import only the language, the plugin package and polytype', () => {
    expect(foreignImports).toEqual([])
  })

  test('are Algorand TypeScript: no TEAL or Python outside the build output', () => {
    expect(foreignSources).toEqual([])
  })
})
