import type { Wedding } from '../model/types'

/**
 * `stuck`: a method that is not exact (gradient flow) stopped without a plan. It says nothing
 * about whether a plan exists; it is never the same as `none`.
 */
export type SolverResult = 'found' | 'none' | 'limit' | 'stuck'

/** One step of a search. Algorithms emit these; they never draw anything. */
export type SolverEvent =
  | { type: 'seat'; guest: number; table: number }
  | { type: 'unseat'; guest: number } // undo
  | { type: 'conflict'; a: number; b: number }
  // Divide and conquer: the unseated guests fall into independent groups (smallest first).
  | { type: 'split'; groups: number[][] }
  // Start solving group `index` of the innermost active split.
  | { type: 'enterGroup'; index: number }
  // Finish the group being solved, with or without a seating for it.
  | { type: 'leaveGroup'; solved: boolean }
  // The innermost active split is over.
  | { type: 'join' }
  // The guest chosen to break a group apart (tried at each free table in turn).
  | { type: 'bridge'; guest: number }
  // Gradient flow: one integration step, with the energy, the conflicts of the hard (argmax) plan
  // and every guest's distribution over the k tables (guest g, table t at g * k + t; 0..255).
  | { type: 'flow'; energy: number; conflicts: number; distribution: Uint8Array }
  // Gradient flow stopped moving with conflicts left: a frustrated local minimum.
  | { type: 'converged'; conflicts: number }
  | { type: 'done'; result: SolverResult }

/** Optional settings. An algorithm ignores the ones it does not use. */
export interface RunOptions {
  /** Pick the guest with the fewest available tables first (DSATUR). */
  heuristic?: boolean
  /** Safety limit on emitted events; when reached the algorithm emits `done` with `limit`. */
  stepLimit?: number
  /** Integration step dt of continuous methods (gradient flow). */
  stepSize?: number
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
  /** Emits split / enterGroup / leaveGroup / join / bridge events (shows the division counters). */
  emitsSplits?: boolean
  /** Left out of the Experiment's default series (it stays available as an option). */
  experimentOptIn?: boolean
  /**
   * Not a decision procedure: it may end with `stuck`, and only its `found` can be trusted.
   * The Experiment charts its outcomes instead of a growth fit and cross-checks every `stuck`.
   */
  oneSided?: boolean
  /**
   * Largest wedding the algorithm is run on in the Experiment (e.g. spectral ordering, whose
   * eigendecomposition is capped at SPECTRAL_MAX_GUESTS). Above it the series is not run.
   */
  maxGuests?: number
  /** Whether the integration step dt changes anything for this algorithm. */
  usesStepSize?: boolean
  complexity: Complexity
  /**
   * One-off work done before the first event that is not a step (e.g. the Jacobi rotations of
   * an eigendecomposition). Reported apart from step counts; never counted in the step limit.
   */
  setupCost?(wedding: Wedding): number
  run(wedding: Wedding, k: number, options?: RunOptions): Generator<SolverEvent>
}
