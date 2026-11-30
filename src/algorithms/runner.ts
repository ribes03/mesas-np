import { UNSEATED, type SeatingPlan, type Wedding } from '../model/types'
import type { Algorithm, RunOptions, SolverResult } from './events'

export interface RunSummary {
  result: SolverResult
  plan: SeatingPlan
  /** Every event except the final `done`. */
  events: number
  seatings: number
  undos: number
  /** `split` events (only divide and conquer emits them). */
  splits: number
  /** `flow` events: integration steps of a continuous method (0 for the others). */
  iterations: number
  ms: number
}

/** Runs an algorithm to completion without animation and rebuilds its final seating plan. */
export function runToEnd(
  algorithm: Algorithm,
  wedding: Wedding,
  k: number,
  options?: RunOptions,
): RunSummary {
  const start = performance.now()
  const plan: SeatingPlan = new Array<number>(wedding.guests.length).fill(UNSEATED)
  let events = 0
  let seatings = 0
  let undos = 0
  let splits = 0
  let iterations = 0
  let result: SolverResult | null = null
  for (const event of algorithm.run(wedding, k, options)) {
    if (event.type === 'done') {
      result = event.result
      break
    }
    events++
    if (event.type === 'seat') {
      plan[event.guest] = event.table
      seatings++
    } else if (event.type === 'unseat') {
      plan[event.guest] = UNSEATED
      undos++
    } else if (event.type === 'split') {
      splits++
    } else if (event.type === 'flow') {
      iterations++
    }
  }
  if (result === null) throw new Error(`Algorithm "${algorithm.id}" ended without a done event`)
  return { result, plan, events, seatings, undos, splits, iterations, ms: performance.now() - start }
}
