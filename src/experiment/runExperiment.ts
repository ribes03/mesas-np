import { DEFAULT_STEP_LIMIT, type Algorithm, type SolverResult } from '../algorithms/events'
import { runToEnd } from '../algorithms/runner'
import { DIFFICULTY_DEGREE, generateWedding, type Structure } from '../model/generator'

/** One curve of the chart: an algorithm run with a fixed number of tables. */
export interface ExperimentSeries {
  algorithmId: string
  k: number
}

export interface ExperimentConfig {
  /** Sizes are 6, 8, 10, ... up to maxN. */
  maxN: number
  /** Weddings per size. Wedding i of each size uses seed baseSeed + i. */
  samples: number
  baseSeed: number
  averageDegree: number
  /** How the weddings' feuds are laid out (default random, the original generator). */
  structure: Structure
  heuristic: boolean
  stepLimit: number
  series: ExperimentSeries[]
}

export interface ExperimentRow {
  n: number
  seed: number
  /** Index into config.series. */
  series: number
  events: number
  undos: number
  ms: number
  result: SolverResult
  /** `split` events (divide and conquer only). */
  splits: number
  /**
   * One-off work before the first step, from the algorithm's `setupCost` (Jacobi rotations for
   * spectral ordering; 0 for the others). Never part of `events`, so never part of the fits.
   */
  setup: number
}

export const DEFAULT_EXPERIMENT: Omit<ExperimentConfig, 'series'> = {
  maxN: 30,
  samples: 10,
  baseSeed: 1,
  averageDegree: DIFFICULTY_DEGREE.hard,
  structure: 'random',
  heuristic: false,
  stepLimit: DEFAULT_STEP_LIMIT,
}

export const MIN_EXPERIMENT_N = 6

export function experimentSizes(maxN: number): number[] {
  const sizes: number[] = []
  for (let n = MIN_EXPERIMENT_N; n <= maxN; n += 2) sizes.push(n)
  return sizes
}

export function seriesLabel(series: ExperimentSeries): string {
  return `${series.algorithmId} k=${series.k}`
}

/**
 * Default curves: every registered algorithm with 3 tables, or with 2 if it only supports 2.
 * With the built-in methods this gives "propagation k=2" and "backtracking k=3".
 */
export function defaultSeries(algorithms: Algorithm[]): ExperimentSeries[] {
  return algorithms
    .filter((a) => !a.experimentOptIn)
    .flatMap((a) =>
    a.supports(3) ? [{ algorithmId: a.id, k: 3 }] : a.supports(2) ? [{ algorithmId: a.id, k: 2 }] : [],
  )
}

export function totalRuns(config: ExperimentConfig): number {
  return experimentSizes(config.maxN).length * config.samples * config.series.length
}

/** Runs every series on the same hard weddings, yielding one row per run. */
export function* runExperiment(
  config: ExperimentConfig,
  findAlgorithm: (id: string) => Algorithm | undefined,
): Generator<ExperimentRow> {
  const algorithms = config.series.map((s) => {
    const algorithm = findAlgorithm(s.algorithmId)
    if (!algorithm) throw new Error(`Unknown algorithm "${s.algorithmId}"`)
    if (!algorithm.supports(s.k)) throw new Error(`"${s.algorithmId}" does not support ${s.k} tables`)
    return algorithm
  })
  for (const n of experimentSizes(config.maxN)) {
    for (let i = 0; i < config.samples; i++) {
      const seed = config.baseSeed + i
      const wedding = generateWedding({ n, averageDegree: config.averageDegree, seed, structure: config.structure })
      for (let s = 0; s < config.series.length; s++) {
        // `ms` includes any setup the run does (e.g. the eigendecomposition); `events` never does.
        const summary = runToEnd(algorithms[s], wedding, config.series[s].k, {
          heuristic: config.heuristic,
          stepLimit: config.stepLimit,
        })
        const setup = algorithms[s].setupCost?.(wedding) ?? 0
        yield {
          n,
          seed,
          series: s,
          events: summary.events,
          undos: summary.undos,
          splits: summary.splits,
          setup,
          ms: summary.ms,
          result: summary.result,
        }
      }
    }
  }
}

export function median(values: number[]): number {
  if (values.length === 0) return NaN
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

export interface MedianPoint {
  n: number
  median: number
  runs: number
  /** Runs stopped by the step limit (their count is a lower bound). */
  limited: number
  /**
   * True when the median itself rests on a capped run, so the real median is unknown and
   * at least this value. Capped runs are the largest counts, so this happens exactly when
   * the upper middle run (or the middle one, for an odd number of runs) was capped.
   */
  capped: boolean
}

/** Whether the median of these runs depends on a run that hit the step limit. */
export function isMedianCapped(runs: Pick<ExperimentRow, 'events' | 'result'>[]): boolean {
  if (runs.length === 0) return false
  // Sort by events; among equal counts, put capped runs last (they are lower bounds).
  const sorted = [...runs].sort(
    (a, b) => a.events - b.events || Number(a.result === 'limit') - Number(b.result === 'limit'),
  )
  return sorted[Math.floor(sorted.length / 2)].result === 'limit'
}

/** Median number of events per size, for each series. */
export function medians(rows: ExperimentRow[], seriesCount: number): MedianPoint[][] {
  return Array.from({ length: seriesCount }, (_, s) => {
    const bySize = new Map<number, ExperimentRow[]>()
    for (const row of rows) {
      if (row.series !== s) continue
      const list = bySize.get(row.n) ?? []
      list.push(row)
      bySize.set(row.n, list)
    }
    return [...bySize.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([n, list]) => ({
        n,
        median: median(list.map((r) => r.events)),
        runs: list.length,
        limited: list.filter((r) => r.result === 'limit').length,
        capped: isMedianCapped(list),
      }))
  })
}

/** CSV with the parameters and app version in `#` comment lines, then one row per run. */
export function experimentCsv(rows: ExperimentRow[], config: ExperimentConfig, version: string): string {
  const lines = [
    `# Wedding Tables experiment`,
    `# app version: ${version}`,
    `# sizes: ${MIN_EXPERIMENT_N}..${config.maxN} step 2; weddings per size: ${config.samples}; seeds: ${config.baseSeed}..${config.baseSeed + config.samples - 1}`,
    `# average feuds per guest: ${config.averageDegree} (hard); structure: ${config.structure}; heuristic: ${config.heuristic}; step limit: ${config.stepLimit}`,
    `# series: ${config.series.map(seriesLabel).join('; ')}`,
    `# capped=true: the run hit the step limit, so its events are a lower bound, not a finished count`,
    `# setup: one-off work before the first step (Jacobi rotations of the eigendecomposition, each O(n) operations; 0 for methods without setup); not included in events; ms includes its time`,
    'n,seed,algorithm,structure,events,undos,splits,setup,ms,result,capped',
    ...rows.map((r) =>
      [
        r.n,
        r.seed,
        seriesLabel(config.series[r.series]),
        config.structure,
        r.events,
        r.undos,
        r.splits,
        r.setup,
        r.ms.toFixed(3),
        r.result,
        r.result === 'limit',
      ].join(','),
    ),
  ]
  return lines.join('\n') + '\n'
}

/** Median setup work per series (0 for series whose algorithm has no setup). */
export function medianSetup(rows: ExperimentRow[], seriesCount: number): number[] {
  return Array.from({ length: seriesCount }, (_, s) => median(rows.filter((r) => r.series === s).map((r) => r.setup)) || 0)
}
