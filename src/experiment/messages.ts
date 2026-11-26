import type { ExperimentConfig, ExperimentRow } from './runExperiment'

/** Main thread -> worker. Cancelling is done by terminating the worker. */
export type ExperimentRequest = { type: 'start'; config: ExperimentConfig }

/** Worker -> main thread. */
export type ExperimentResponse =
  | { type: 'rows'; rows: ExperimentRow[]; done: number; total: number }
  | { type: 'finished' }
  | { type: 'failed'; message: string }
