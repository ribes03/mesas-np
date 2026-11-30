/// <reference lib="webworker" />
import { findAlgorithm } from '../algorithms/registry'
import type { ExperimentRequest, ExperimentResponse } from './messages'
import { runExperiment, totalRuns, type ExperimentRow } from './runExperiment'

// Runs the Experiment off the main thread and streams rows back in small batches.
const scope = self as unknown as DedicatedWorkerGlobalScope
const post = (message: ExperimentResponse) => scope.postMessage(message)

scope.onmessage = (event: MessageEvent<ExperimentRequest>) => {
  const { config } = event.data
  const total = totalRuns(config)
  let done = 0
  let batch: ExperimentRow[] = []
  let lastPost = performance.now()
  let pointStart = performance.now()
  let pointRuns = 0
  const flush = () => {
    post({ type: 'rows', rows: batch, done, total })
    batch = []
    lastPost = performance.now()
  }
  try {
    const rows = runExperiment(config, findAlgorithm, {
      onSkip: (runs) => {
        done += runs
      },
      onPoint: (x) => {
        flush()
        const now = performance.now()
        post({ type: 'point', x, ms: now - pointStart, runs: pointRuns })
        pointStart = now
        pointRuns = 0
      },
    })
    for (const row of rows) {
      batch.push(row)
      done++
      pointRuns++
      if (performance.now() - lastPost > 100) flush()
    }
    flush()
    post({ type: 'finished' })
  } catch (error) {
    post({ type: 'failed', message: (error as Error).message })
  }
}
