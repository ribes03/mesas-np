import { LocalizedError } from './errors'

/** A wedding guest. `id` is the guest's index in `Wedding.guests`. */
export interface Guest {
  id: number
  name: string
}

/** Two guests who must not share a table. Always stored with `a < b`. */
export interface Feud {
  a: number
  b: number
}

export interface Wedding {
  guests: Guest[]
  feuds: Feud[]
}

/**
 * Table assigned to each guest, indexed by guest id.
 * Tables are numbered from 1; 0 means the guest is not seated yet.
 */
export type SeatingPlan = number[]

export const UNSEATED = 0

/** Neighbour lists: `adjacency[g]` holds every guest feuding with `g`. */
export function buildAdjacency(wedding: Wedding): number[][] {
  const adjacency: number[][] = wedding.guests.map(() => [])
  for (const { a, b } of wedding.feuds) {
    adjacency[a].push(b)
    adjacency[b].push(a)
  }
  return adjacency
}

/** Builds a wedding from a guest count and a list of pairs, normalising and de-duplicating feuds. */
export function makeWedding(names: string[], pairs: Iterable<readonly [number, number]>): Wedding {
  const n = names.length
  const seen = new Set<number>()
  const feuds: Feud[] = []
  for (const [x, y] of pairs) {
    if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= n || y >= n) {
      throw new LocalizedError('error.unknownGuest', { a: x, b: y })
    }
    if (x === y) continue
    const a = Math.min(x, y)
    const b = Math.max(x, y)
    const key = a * n + b
    if (seen.has(key)) continue
    seen.add(key)
    feuds.push({ a, b })
  }
  return { guests: names.map((name, id) => ({ id, name })), feuds }
}
