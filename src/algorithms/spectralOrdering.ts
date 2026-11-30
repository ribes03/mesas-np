import { fiedlerOrder, spectrumOf } from '../model/spectral'
import { backtrackingRun } from './backtracking'
import type { Algorithm } from './events'

/**
 * Backtracking that decides guests in the order of their Fiedler-vector entries, so guests close
 * together in the feud graph are decided one after another and clashes show up early.
 *
 * Same search, events, symmetry breaking and step limit as backtracking; the heuristic switch
 * still turns DSATUR on (the spectral order then only breaks ties). The eigendecomposition is
 * computed once before the first event; it is not a step, and `setupCost` reports it apart.
 */
export const spectralOrdering: Algorithm = {
  id: 'spectralOrdering',
  nameKey: 'algorithm.spectralOrdering.name',
  descriptionKey: 'algorithm.spectralOrdering.description',
  supports: (k) => k >= 1,
  usesHeuristic: true,
  experimentOptIn: true,
  complexity: {
    notation: 'O(k^n)',
    kind: 'exponential',
    explanationKey: 'complexity.spectralOrdering',
    evaluate: (n, _m, k) => BigInt(k) ** BigInt(n),
  },
  setupCost: (wedding) => spectrumOf(wedding).rotations,
  run: (wedding, k, options) => backtrackingRun(wedding, k, options, fiedlerOrder(wedding)),
}
