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

/**
 * Cost of a method in Big-O notation, with n = guests, m = feuds, k = tables.
 * For a method with no proven bound use notation "unknown" and kind 'exponential'.
 */
export interface Complexity {
  /** E.g. "O(n + m)" or "O(k^n)". Written with the letters n, m and k; never translated. */
  notation: string
  kind: 'polynomial' | 'exponential'
  /** Translation key of one plain sentence saying why this bound holds. */
  explanationKey: string
  /** The bound evaluated for one wedding. */
  evaluate(n: number, m: number, k: number): bigint
}

/** Contract every pluggable algorithm satisfies. Register new ones in `registry.ts`. */
export interface Algorithm {
  /** Stable identifier; used in the URL and in exported files. */
  id: string
  /** Translation key of the name shown in the method selector (see src/i18n/en.ts). */
  nameKey: string
  /** Translation key of a one-sentence description. */
  descriptionKey: string
  /** Whether the algorithm can handle `k` tables (e.g. propagation only handles 2). */
  supports(k: number): boolean
  /** Whether the "Heuristic" option changes anything for this algorithm. */
  usesHeuristic?: boolean
  complexity: Complexity
  run(wedding: Wedding, k: number, options?: RunOptions): Generator<SolverEvent>
}
