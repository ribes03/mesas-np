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
  try {
    for (const row of runExperiment(config, findAlgorithm)) {
      batch.push(row)
      done++
      if (performance.now() - lastPost > 100) {
        post({ type: 'rows', rows: batch, done, total })
        batch = []
        lastPost = performance.now()
      }
    }
    post({ type: 'rows', rows: batch, done, total })
    post({ type: 'finished' })
  } catch (error) {
    post({ type: 'failed', message: (error as Error).message })
  }
}
