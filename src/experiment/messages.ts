import type { ExperimentConfig, ExperimentRow } from './runExperiment'

/** Main thread -> worker. Cancelling is done by terminating the worker. */
export type ExperimentRequest = { type: 'start'; config: ExperimentConfig }

/**
 * Worker -> main thread. `done` counts finished and skipped runs, out of `total`.
 * `point`: one size (or degree) is finished, with its wall-clock time and number of runs,
 * for the rough estimate of the time left.
 */
export type ExperimentResponse =
  | { type: 'rows'; rows: ExperimentRow[]; done: number; total: number }
  | { type: 'point'; x: number; ms: number; runs: number }
  | { type: 'finished' }
  | { type: 'failed'; message: string }
