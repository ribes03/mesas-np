import { backtracking } from './backtracking'
import { divideAndConquer } from './divideAndConquer'
import type { Algorithm } from './events'
import { gradientFlow } from './gradientFlow'
import { spectralOrdering } from './spectralOrdering'
import { twoTables } from './twoTables'

/**
 * Every algorithm the app offers. The method selector, the animation, the counters and the
 * Experiment all read this list, so adding a method only takes one line here.
 * See TEMPLATE.ts for a minimal example.
 */
export const ALGORITHMS: Algorithm[] = [
  twoTables,
  backtracking,
  divideAndConquer,
  spectralOrdering,
  gradientFlow,
]

export function findAlgorithm(id: string): Algorithm | undefined {
  return ALGORITHMS.find((algorithm) => algorithm.id === id)
}

/** The first registered algorithm that supports `k` tables (the default when switching k). */
export function defaultAlgorithmFor(k: number): Algorithm {
  const algorithm = ALGORITHMS.find((a) => a.supports(k))
  if (!algorithm) throw new Error(`No registered algorithm supports ${k} tables`)
  return algorithm
}
