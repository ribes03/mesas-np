import { buildAdjacency, UNSEATED, type Wedding } from '../model/types'
import { DEFAULT_STEP_LIMIT, type Algorithm, type RunOptions, type SolverEvent } from './events'

/**
 * Backtracking for any number of tables.
 *
 * Guests are seated one at a time (in index order, or by the DSATUR heuristic). Each guest
 * tries tables 1..k that no seated enemy occupies; if none is free, the previous guest is
 * unseated and moves on to their next table. The first guest always sits at table 1
 * (tables are interchangeable, so this removes symmetric duplicates).
 *
 * Written iteratively so that each event costs O(1) generator overhead.
 *
 * `order` (a permutation of the guests) replaces index order: without the heuristic guests are
 * decided in that order; with it, DSATUR ties are broken by position in `order`. Variants such
 * as spectral ordering reuse this search by passing their own order.
 */
export function* backtrackingRun(
  wedding: Wedding,
  k: number,
  options: RunOptions = {},
  order?: readonly number[],
): Generator<SolverEvent> {
  const n = wedding.guests.length
  const limit = options.stepLimit ?? DEFAULT_STEP_LIMIT
  const heuristic = options.heuristic ?? false
  const adjacency = buildAdjacency(wedding)
  const sequence = order ?? Array.from({ length: n }, (_, i) => i)

  const plan = new Int32Array(n) // 0 = unseated
  // blocked[g * (k + 1) + t] = number of seated enemies of g at table t
  const blocked = new Int32Array(n * (k + 1))
  // available[g] = number of tables in 1..k with no seated enemy of g
  const available = new Int32Array(n).fill(k)
  const guestAtDepth = new Int32Array(n).fill(-1)
  const nextTable = new Int32Array(n + 1).fill(1)
  let events = 0

  const seat = (guest: number, table: number) => {
    plan[guest] = table
    for (const enemy of adjacency[guest]) {
      if (blocked[enemy * (k + 1) + table]++ === 0) available[enemy]--
    }
  }
  const unseat = (guest: number) => {
    const table = plan[guest]
    plan[guest] = UNSEATED
    for (const enemy of adjacency[guest]) {
      if (--blocked[enemy * (k + 1) + table] === 0) available[enemy]++
    }
  }
  /** DSATUR: fewest available tables, then most unseated enemies, then earliest in `sequence`. */
  const pickGuest = (): number => {
    let best = -1
    let bestAvailable = Infinity
    let bestDegree = -1
    for (const g of sequence) {
      if (plan[g] !== UNSEATED) continue
      if (available[g] > bestAvailable) continue
      let degree = 0
      for (const enemy of adjacency[g]) if (plan[enemy] === UNSEATED) degree++
      if (available[g] < bestAvailable || degree > bestDegree) {
        best = g
        bestAvailable = available[g]
        bestDegree = degree
      }
    }
    return best
  }

  let depth = 0
  while (depth < n) {
    if (guestAtDepth[depth] === -1) {
      guestAtDepth[depth] = heuristic ? pickGuest() : sequence[depth]
      nextTable[depth] = 1
    }
    const guest = guestAtDepth[depth]
    const maxTable = depth === 0 ? 1 : k // symmetry breaking
    let table = nextTable[depth]
    while (table <= maxTable && blocked[guest * (k + 1) + table] > 0) table++

    if (events >= limit) {
      yield { type: 'done', result: 'limit' }
      return
    }

    if (table <= maxTable) {
      seat(guest, table)
      nextTable[depth] = table + 1
      events++
      yield { type: 'seat', guest, table }
      depth++
    } else {
      // No table left for this guest: forget the choice at this depth and undo the previous guest.
      guestAtDepth[depth] = -1
      depth--
      if (depth < 0) {
        yield { type: 'done', result: 'none' }
        return
      }
      const previous = guestAtDepth[depth]
      unseat(previous)
      events++
      yield { type: 'unseat', guest: previous }
    }
  }
  yield { type: 'done', result: 'found' }
}

export const backtracking: Algorithm = {
  id: 'backtracking',
  nameKey: 'algorithm.backtracking.name',
  descriptionKey: 'algorithm.backtracking.description',
  supports: (k) => k >= 1,
  usesHeuristic: true,
  complexity: {
    notation: 'O(k^n)',
    kind: 'exponential',
    explanationKey: 'complexity.backtracking',
    evaluate: (n, _m, k) => BigInt(k) ** BigInt(n),
  },
  run: (wedding, k, options) => backtrackingRun(wedding, k, options),
}
