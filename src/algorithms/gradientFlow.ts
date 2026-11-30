import { mulberry32 } from '../model/random'
import { buildAdjacency, type Wedding } from '../model/types'
import { DEFAULT_STEP_LIMIT, type Algorithm, type RunOptions, type SolverEvent } from './events'
import { verify } from './verify'

/** Default integration step dt. */
export const DEFAULT_STEP_SIZE = 0.5
/** Allowed range for dt (from the UI or a link). */
export const MIN_STEP_SIZE = 0.01
export const MAX_STEP_SIZE = 5
/** Energy changes below this count as "not moving". */
export const ENERGY_TOLERANCE = 1e-6
/** Consecutive quiet steps before the flow is declared converged. */
export const CONVERGENCE_WINDOW = 25
/** Probabilities never drop below this, so a guest can still leave a table when another is better. */
const FLOOR = 1e-12
/** Size of the starting noise around the uniform distribution (fraction of 1/k). */
const NOISE = 0.1

/**
 * A seed derived from the wedding itself (FNV-1a over n and the feuding pairs), so the same
 * wedding always starts from the same noise, on any machine, without a separate seed option.
 */
export function weddingSeed(wedding: Wedding): number {
  let h = 0x811c9dc5
  const mix = (x: number) => {
    h ^= x
    h = Math.imul(h, 0x01000193) >>> 0
  }
  mix(wedding.guests.length)
  for (const { a, b } of wedding.feuds) {
    mix(a)
    mix(b)
  }
  return h >>> 0
}

/** E = Σ over feuding pairs of p_a · p_b (0 exactly when every feuding pair is on disjoint tables). */
export function flowEnergy(wedding: Wedding, p: Float64Array, k: number): number {
  let energy = 0
  for (const { a, b } of wedding.feuds) {
    for (let t = 0; t < k; t++) energy += p[a * k + t] * p[b * k + t]
  }
  return energy
}

/**
 * Continuous gradient flow on the product of simplices (one probability vector per guest).
 *
 * Exponentiated-gradient (replicator / softmax) dynamics: each step multiplies every p_i,t by
 * e^(−dt · ∂E/∂p_i,t), where ∂E/∂p_i,t = Σ over i's enemies j of p_j,t, then renormalises.
 * The hard plan is each guest's argmax table, checked with verify() after every step.
 *
 * Ends with `found` when the hard plan has no conflicts; with `converged` + `stuck` when the
 * energy has stopped moving and no guest has a strictly better table, yet conflicts remain (a
 * frustrated local minimum, never a proof that no plan exists); or with `limit`.
 */
export function* gradientFlowRun(wedding: Wedding, k: number, options: RunOptions = {}): Generator<SolverEvent> {
  const n = wedding.guests.length
  const limit = options.stepLimit ?? DEFAULT_STEP_LIMIT
  const dt = Math.min(MAX_STEP_SIZE, Math.max(MIN_STEP_SIZE, options.stepSize ?? DEFAULT_STEP_SIZE))
  if (n === 0 || wedding.feuds.length === 0) {
    // Nothing to flow: everyone at table 1 is already a plan.
    for (let g = 0; g < n; g++) yield { type: 'seat', guest: g, table: 1 }
    yield { type: 'done', result: 'found' }
    return
  }
  const adjacency = buildAdjacency(wedding)
  const random = mulberry32(weddingSeed(wedding))
  const p = new Float64Array(n * k)
  for (let g = 0; g < n; g++) {
    let sum = 0
    for (let t = 0; t < k; t++) {
      const value = (1 + NOISE * (random() - 0.5)) / k
      p[g * k + t] = value
      sum += value
    }
    for (let t = 0; t < k; t++) p[g * k + t] /= sum
  }
  const gradient = new Float64Array(n * k)
  const plan: number[] = new Array<number>(n).fill(0)
  let events = 0
  let quiet = 0
  let energy = flowEnergy(wedding, p, k)

  const computeGradient = () => {
    gradient.fill(0)
    for (let g = 0; g < n; g++) {
      for (const enemy of adjacency[g]) {
        for (let t = 0; t < k; t++) gradient[g * k + t] += p[enemy * k + t]
      }
    }
  }

  while (true) {
    // One integration step.
    computeGradient()
    for (let g = 0; g < n; g++) {
      let lowest = Infinity
      for (let t = 0; t < k; t++) lowest = Math.min(lowest, gradient[g * k + t])
      let sum = 0
      for (let t = 0; t < k; t++) {
        // Shifting by the smallest gradient leaves the normalised result unchanged and avoids underflow.
        const value = p[g * k + t] * Math.exp(-dt * (gradient[g * k + t] - lowest))
        p[g * k + t] = value
        sum += value
      }
      let renormalise = 0
      for (let t = 0; t < k; t++) {
        const value = Math.max(FLOOR, p[g * k + t] / sum)
        p[g * k + t] = value
        renormalise += value
      }
      for (let t = 0; t < k; t++) p[g * k + t] /= renormalise
    }

    // The hard plan: each guest's most likely table. Animate the guests whose argmax changed.
    for (let g = 0; g < n; g++) {
      let best = 0
      for (let t = 1; t < k; t++) if (p[g * k + t] > p[g * k + best]) best = t
      if (plan[g] !== best + 1) {
        if (events >= limit) {
          yield { type: 'done', result: 'limit' }
          return
        }
        plan[g] = best + 1
        events++
        yield { type: 'seat', guest: g, table: best + 1 }
      }
    }

    const previous = energy
    energy = flowEnergy(wedding, p, k)
    const conflicts = verify(wedding, plan).length
    if (events >= limit) {
      yield { type: 'done', result: 'limit' }
      return
    }
    const distribution = new Uint8Array(n * k)
    for (let i = 0; i < n * k; i++) distribution[i] = Math.round(p[i] * 255)
    events++
    yield { type: 'flow', energy, conflicts, distribution }

    if (conflicts === 0) {
      yield { type: 'done', result: 'found' }
      return
    }
    quiet = Math.abs(energy - previous) < ENERGY_TOLERANCE ? quiet + 1 : 0
    if (quiet >= CONVERGENCE_WINDOW && isLocalMinimum(plan)) {
      if (events >= limit) {
        yield { type: 'done', result: 'limit' }
        return
      }
      yield { type: 'converged', conflicts }
      yield { type: 'done', result: 'stuck' }
      return
    }
  }

  /** No guest has a table with strictly fewer (weighted) enemies than their argmax table. */
  function isLocalMinimum(current: number[]): boolean {
    computeGradient()
    for (let g = 0; g < n; g++) {
      const own = gradient[g * k + current[g] - 1]
      for (let t = 0; t < k; t++) if (gradient[g * k + t] < own - 1e-6) return false
    }
    return true
  }
}

export const gradientFlow: Algorithm = {
  id: 'gradientFlow',
  nameKey: 'algorithm.gradientFlow.name',
  descriptionKey: 'algorithm.gradientFlow.description',
  supports: (k) => k >= 2,
  oneSided: true,
  usesStepSize: true,
  experimentOptIn: true,
  complexity: {
    notation: 'unknown',
    kind: 'exponential',
    explanationKey: 'complexity.gradientFlow',
    evaluate: () => 0n,
  },
  run: (wedding, k, options) => gradientFlowRun(wedding, k, options),
}
