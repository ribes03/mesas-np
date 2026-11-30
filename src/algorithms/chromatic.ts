import type { Wedding } from '../model/types'
import { backtrackingRun } from './backtracking'

/** Steps allowed in total (over every number of tables tried) when looking for the true minimum. */
export const CHROMATIC_BUDGET = 400_000

/**
 * The fewest tables that seat this wedding (its chromatic number), or null when unknown:
 * tries k = 2, 3, … with backtracking (DSATUR), all runs together capped at `budget` steps.
 * Exact whenever every run finishes; running out of budget makes the answer unknown.
 */
export function chromaticNumber(wedding: Wedding, budget = CHROMATIC_BUDGET): number | null {
  const n = wedding.guests.length
  if (n === 0) return 0
  if (wedding.feuds.length === 0) return 1
  let left = budget
  for (let k = 2; k <= n; k++) {
    if (left <= 0) return null
    let result: string | null = null
    let steps = 0
    for (const event of backtrackingRun(wedding, k, { heuristic: true, stepLimit: left })) {
      if (event.type === 'done') result = event.result
      else steps++
    }
    if (result === 'found') return k
    if (result === 'limit') return null
    left -= steps
  }
  return n
}
