import type { Wedding } from '../model/types'

export type SolverResult = 'found' | 'none' | 'limit'

/** One step of a search. Algorithms emit these; they never draw anything. */
export type SolverEvent =
  | { type: 'seat'; guest: number; table: number }
  | { type: 'unseat'; guest: number } // undo
  | { type: 'conflict'; a: number; b: number }
  | { type: 'done'; result: SolverResult }

/** Optional settings. An algorithm ignores the ones it does not use. */
export interface RunOptions {
  /** Pick the guest with the fewest available tables first (DSATUR). */
  heuristic?: boolean
  /** Safety limit on emitted events; when reached the algorithm emits `done` with `limit`. */
  stepLimit?: number
}

export const DEFAULT_STEP_LIMIT = 5_000_000

/** Contract every pluggable algorithm satisfies. Register new ones in `registry.ts`. */
export interface Algorithm {
  /** Stable identifier; used in the URL and in exported files. */
  id: string
  /** Shown in the method selector. */
  name: string
  description: string
  /** Whether the algorithm can handle `k` tables (e.g. propagation only handles 2). */
  supports(k: number): boolean
  /** Whether the "Heuristic" option changes anything for this algorithm. */
  usesHeuristic?: boolean
  run(wedding: Wedding, k: number, options?: RunOptions): Generator<SolverEvent>
}
