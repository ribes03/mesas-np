import type { Wedding } from '../model/types'
import { backtrackingRun } from './backtracking'

/** Steps allowed per number of tables when looking for the true minimum. */
export const CHROMATIC_BUDGET = 200_000

/**
 * The fewest tables that seat this wedding (its chromatic number), or null when unknown:
 * tries k = 1, 2, 3, … with backtracking (DSATUR), each run capped at `budget` steps.
 * Exact whenever every run finishes; a run that hits the cap makes the answer unknown.
 */
export function chromaticNumber(wedding: Wedding, budget = CHROMATIC_BUDGET): number | null {
  const n = wedding.guests.length
  if (n === 0) return 0
  if (wedding.feuds.length === 0) return 1
  for (let k = 2; k <= n; k++) {
    let result: string | null = null
    for (const event of backtrackingRun(wedding, k, { heuristic: true, stepLimit: budget })) {
      if (event.type === 'done') result = event.result
    }
    if (result === 'found') return k
    if (result === 'limit') return null
  }
  return n
}
