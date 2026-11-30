/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/**
 * Guard for DESIGN.md: colours are design variables defined once in the :root block of
 * src/index.css. Components and the rest of the stylesheet must use var(--…), never a literal.
 */

const COLOR_LITERAL = /#[0-9a-fA-F]{3,8}\b|\b(?:rgb|rgba|hsl|hsla|oklch|oklab|lab|lch|hwb)\(/g

const components = import.meta.glob(['./**/*.{ts,tsx}', '!./**/*.test.ts', '../App.tsx'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

// Vitest serves CSS imports as empty strings, so the stylesheet is read from disk.
const stylesheet = readFileSync(new URL('../index.css', import.meta.url), 'utf8')

function literalsIn(source: string): string[] {
  return [...source.matchAll(COLOR_LITERAL)].map((m) => m[0])
}

describe('design tokens', () => {
  it('scans the UI components', () => {
    expect(Object.keys(components).length).toBeGreaterThan(10)
  })

  for (const [path, source] of Object.entries(components)) {
    it(`${path} has no hard-coded colours`, () => {
      expect(literalsIn(source)).toEqual([])
    })
  }

  it('index.css only defines colours inside :root', () => {
    const root = /:root\s*\{[^}]*\}/.exec(stylesheet)
    expect(root).not.toBeNull()
    const outside = stylesheet.replace(root![0], '')
    expect(literalsIn(outside)).toEqual([])
  })

  it('defines every colour token named in DESIGN.md', () => {
    const root = /:root\s*\{[^}]*\}/.exec(stylesheet)![0]
    const tokens = [
      'sheet', 'ink', 'ink-2', 'muted', 'hair', 'ruling', 'ruling-soft', 'ruling-faint', 'signal', 'ochre', 'field',
      'table-unseated', 'table-1', 'table-2', 'table-3', 'table-4', 'table-5', 'table-6',
      'cut-minus', 'cut-plus', 'heat-0', 'heat-1', 'heat-2', 'heat-3', 'heat-4', 'heat-5', 'heat-6',
    ]
    for (const token of tokens) expect(root, token).toMatch(new RegExp(`--${token}:`))
  })

  it('every var(--…) used in components is defined', () => {
    const root = /:root\s*\{[^}]*\}/.exec(stylesheet)![0]
    const used = new Set(
      Object.values(components).flatMap((source) => [...source.matchAll(/var\(--([a-z0-9-]+)/g)].map((m) => m[1])),
    )
    // tableColor builds --table-N from a template literal.
    used.delete('table-')
    used.delete('heat-')
    for (const name of used) expect(root, name).toMatch(new RegExp(`--${name}:`))
  })
})
