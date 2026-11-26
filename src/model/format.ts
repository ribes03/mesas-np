import { LocalizedError } from './errors'
import { guestNames } from './generator'
import { makeWedding, type SeatingPlan, type Wedding } from './types'

/** Identifier written into exported JSON files so that imports can recognise them. */
export const WEDDING_FORMAT = 'wedding-tables/wedding'
export const SEATING_PLAN_FORMAT = 'wedding-tables/seating-plan'

/** Largest imported wedding accepted, checked before anything is allocated. */
export const MAX_IMPORT_GUESTS = 5000
export const MAX_IMPORT_FEUDS = 200_000

function checkSize(guests: number, feuds: number) {
  if (guests > MAX_IMPORT_GUESTS) {
    throw new LocalizedError('error.tooManyGuests', { count: guests, limit: MAX_IMPORT_GUESTS })
  }
  if (feuds > MAX_IMPORT_FEUDS) {
    throw new LocalizedError('error.tooManyFeuds', { count: feuds, limit: MAX_IMPORT_FEUDS })
  }
}

export interface WeddingJson {
  format: typeof WEDDING_FORMAT
  version: 1
  guests: string[]
  /** Pairs of guest indices (0-based). */
  feuds: [number, number][]
}

export function weddingToJson(wedding: Wedding): string {
  const data: WeddingJson = {
    format: WEDDING_FORMAT,
    version: 1,
    guests: wedding.guests.map((g) => g.name),
    feuds: wedding.feuds.map((f) => [f.a, f.b]),
  }
  return JSON.stringify(data, null, 2) + '\n'
}

export function weddingFromJson(text: string): Wedding {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new LocalizedError('error.notJson')
  }
  if (typeof data !== 'object' || data === null) throw new LocalizedError('error.notObject')
  const { guests, feuds } = data as Record<string, unknown>
  if (!Array.isArray(guests) || !guests.every((g) => typeof g === 'string')) {
    throw new LocalizedError('error.guestsList')
  }
  if (Array.isArray(feuds)) checkSize(guests.length, feuds.length)
  if (
    !Array.isArray(feuds) ||
    !feuds.every((f) => Array.isArray(f) && f.length === 2 && f.every(Number.isInteger))
  ) {
    throw new LocalizedError('error.feudsList')
  }
  return makeWedding(guests as string[], feuds as [number, number][])
}

/** DIMACS graph colouring format: `p edge n m`, then one `e u v` line per feud (1-based). */
export function weddingToDimacs(wedding: Wedding): string {
  const lines = [
    'c Wedding Tables export: guests are nodes, feuds are edges, tables are colours',
    `p edge ${wedding.guests.length} ${wedding.feuds.length}`,
    ...wedding.feuds.map((f) => `e ${f.a + 1} ${f.b + 1}`),
  ]
  return lines.join('\n') + '\n'
}

/**
 * Parses a DIMACS `.col` file. Comment lines (`c`) are ignored, `p edge` and `p col` headers
 * are accepted, and duplicate or reversed edges (common in published instances) are merged.
 */
export function weddingFromDimacs(text: string): Wedding {
  let n: number | null = null
  const pairs: [number, number][] = []
  const lines = text.split(/\r?\n/)
  for (let i = 0; i < lines.length; i++) {
    const parts = lines[i].trim().split(/\s+/)
    if (parts[0] === '' || parts[0] === 'c') continue
    if (parts[0] === 'p') {
      if (parts.length < 3 || !/^(edge|col)$/.test(parts[1])) {
        throw new LocalizedError('error.dimacsHeader', { line: i + 1 })
      }
      n = Number(parts[2])
      if (!Number.isInteger(n) || n < 0) throw new LocalizedError('error.dimacsNodeCount', { line: i + 1 })
      checkSize(n, 0)
    } else if (parts[0] === 'e') {
      if (n === null) throw new LocalizedError('error.dimacsEdgeBeforeHeader', { line: i + 1 })
      const u = Number(parts[1])
      const v = Number(parts[2])
      if (!Number.isInteger(u) || !Number.isInteger(v) || u < 1 || v < 1 || u > n || v > n) {
        throw new LocalizedError('error.dimacsBadEdge', { line: i + 1, edge: lines[i].trim() })
      }
      pairs.push([u - 1, v - 1])
      checkSize(n, pairs.length)
    }
    // Other line types (e.g. "n" node weights) are not used and are skipped.
  }
  if (n === null) throw new LocalizedError('error.dimacsMissingHeader')
  return makeWedding(guestNames(n), pairs)
}

/** Imports a wedding, choosing the format from the file name or, failing that, the content. */
export function parseWeddingFile(fileName: string, text: string): Wedding {
  if (/\.json$/i.test(fileName)) return weddingFromJson(text)
  if (/\.(col|dimacs|txt)$/i.test(fileName)) return weddingFromDimacs(text)
  return text.trimStart().startsWith('{') ? weddingFromJson(text) : weddingFromDimacs(text)
}

export function seatingPlanToJson(
  wedding: Wedding,
  plan: SeatingPlan,
  k: number,
  algorithmId: string,
): string {
  return (
    JSON.stringify(
      {
        format: SEATING_PLAN_FORMAT,
        version: 1,
        tables: k,
        algorithm: algorithmId,
        seating: wedding.guests.map((g) => ({ guest: g.id, name: g.name, table: plan[g.id] })),
      },
      null,
      2,
    ) + '\n'
  )
}

/**
 * Compact text form of a wedding for the URL fragment: `<n>.<a>-<b>_<a>-<b>...` with base-36
 * guest indices. Guest names are not stored; they are regenerated from the fixed list.
 */
export function encodeWeddingCompact(wedding: Wedding): string {
  const feuds = wedding.feuds.map((f) => `${f.a.toString(36)}-${f.b.toString(36)}`).join('_')
  return `${wedding.guests.length.toString(36)}.${feuds}`
}

export function decodeWeddingCompact(text: string): Wedding {
  const match = /^([0-9a-z]+)\.([0-9a-z_-]*)$/.exec(text)
  if (!match) throw new LocalizedError('error.linkWedding')
  const n = parseInt(match[1], 36)
  checkSize(n, match[2] ? match[2].split('_').length : 0)
  const pairs: [number, number][] = match[2]
    ? match[2].split('_').map((pair) => {
        const [a, b] = pair.split('-').map((x) => parseInt(x, 36))
        return [a, b]
      })
    : []
  return makeWedding(guestNames(n), pairs)
}
