import { DEFAULT_STEP_LIMIT, type Algorithm, type SolverResult } from '../algorithms/events'
import { runToEnd, type RunSummary } from '../algorithms/runner'
import { isValidSeatingPlan } from '../algorithms/verify'
import { DIFFICULTY_DEGREE, generateWedding, type Structure } from '../model/generator'
import { SPECTRAL_MAX_GUESTS } from '../model/spectral'

/** One curve of the chart: an algorithm run with a fixed number of tables. */
export interface ExperimentSeries {
  algorithmId: string
  k: number
  /**
   * DSATUR on or off for this series alone, so backtracking with and without it can be compared
   * on the same weddings. Unset: the config's `heuristic`.
   */
  heuristic?: boolean
}

export interface ExperimentConfig {
  /** Sizes are minN, minN + sizeStep, … up to maxN (at most EXPERIMENT_MAX_N). */
  minN: number
  maxN: number
  sizeStep: number
  /** Weddings per size. Wedding i of each size uses seed baseSeed + i. */
  samples: number
  baseSeed: number
  averageDegree: number
  /** How the weddings' feuds are laid out (default random, the original generator). */
  structure: Structure
  /**
   * `size`: n = 6, 8, … up to maxN at the hard average degree. `degree`: n = maxN and the
   * average degree swept over DEGREE_SWEEP, to show the hardness peak near 4.7.
   */
  sweep: Sweep
  heuristic: boolean
  stepLimit: number
  /**
   * Size sweep only: once a series' median hits the step limit at two sizes in a row, skip that
   * series at the larger sizes (they would only repeat the limit).
   */
  stopAfterWall: boolean
  /**
   * Re-check every `none` of an exact method with a second exact method written independently
   * (NEGATIVE_CHECKER), within the same step limit.
   */
  checkNegatives: boolean
  series: ExperimentSeries[]
}

/** Largest wedding the Experiment generates (the hall stays capped at MAX_GUESTS). */
export const EXPERIMENT_MAX_N = 400
/** Capped medians in a row after which a series stops (see `stopAfterWall`). */
export const WALL_STOP_SIZES = 2

export type Sweep = 'size' | 'degree'

/** Average degrees of the difficulty sweep: 2, 2.25, …, 7 (fine enough to place the peak). */
export const DEGREE_SWEEP = Array.from({ length: 21 }, (_, i) => 2 + i / 4)

/** Exact method used to cross-check every `stuck` verdict of a one-sided method. */
export const CROSS_CHECK = { algorithmId: 'backtracking', heuristic: true }

/**
 * The independent exact method that re-checks a `none`. Backtracking (with or without DSATUR),
 * spectral ordering (backtracking in another order) and propagation are checked by divide and
 * conquer, which shares no search code with them; divide and conquer is checked by backtracking
 * with DSATUR.
 */
export function negativeCheckerFor(algorithmId: string): { algorithmId: string; heuristic: boolean } {
  return algorithmId === 'divideAndConquer'
    ? { algorithmId: 'backtracking', heuristic: true }
    : { algorithmId: 'divideAndConquer', heuristic: false }
}

export interface ExperimentRow {
  n: number
  /** Average degree of the wedding (feuding pairs per guest). */
  degree: number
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
  /** Integration steps of a continuous method (`flow` events); 0 for the others. */
  iterations: number
  /**
   * For a `stuck` run of a one-sided method: the exact method's verdict on the same wedding
   * (`found` = a plan existed and the continuous method missed it). Null otherwise.
   */
  crossCheck: SolverResult | null
  /**
   * For a `none` of an exact method: the independent checker's verdict on the same wedding
   * (`none` agrees, `limit` = could not be checked, `found` = a verified plan: a disagreement).
   * Null otherwise.
   */
  negativeCheck: SolverResult | null
}

export const DEFAULT_EXPERIMENT: Omit<ExperimentConfig, 'series'> = {
  minN: 6,
  maxN: 30,
  sizeStep: 2,
  samples: 10,
  baseSeed: 1,
  averageDegree: DIFFICULTY_DEGREE.hard,
  structure: 'random',
  sweep: 'size',
  heuristic: false,
  stepLimit: DEFAULT_STEP_LIMIT,
  stopAfterWall: true,
  checkNegatives: true,
}

export const MIN_EXPERIMENT_N = 6

export function experimentSizes(maxN: number, minN = MIN_EXPERIMENT_N, step = 2): number[] {
  const sizes: number[] = []
  for (let n = minN; n <= maxN; n += Math.max(1, step)) sizes.push(n)
  return sizes
}

/** Never translated: used in the CSV. DSATUR series are `<id>+dsatur k=<k>`. */
export function seriesLabel(series: ExperimentSeries): string {
  return `${series.algorithmId}${series.heuristic ? '+dsatur' : ''} k=${series.k}`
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

/** The (n, average degree) points of an experiment, in order. */
export function experimentPoints(config: ExperimentConfig): { n: number; degree: number }[] {
  return config.sweep === 'degree'
    ? DEGREE_SWEEP.map((degree) => ({ n: config.maxN, degree }))
    : experimentSizes(config.maxN, config.minN, config.sizeStep).map((n) => ({ n, degree: config.averageDegree }))
}

/** The x value of a row on the chart: n, or the average degree in the difficulty sweep. */
export function xOf(row: Pick<ExperimentRow, 'n' | 'degree'>, sweep: Sweep): number {
  return sweep === 'degree' ? row.degree : row.n
}

export function totalRuns(config: ExperimentConfig): number {
  return experimentPoints(config).length * config.samples * config.series.length
}

export interface ExperimentHooks {
  /** Runs that will not happen (size cap of a method, or stopped after its wall). */
  onSkip?(runs: number): void
  /** All weddings of one point (size or degree) are done. */
  onPoint?(x: number): void
}

/**
 * Runs every series on the same hard weddings, yielding one row per run.
 * A series is skipped at sizes above its algorithm's `maxGuests`, and, with `stopAfterWall` in
 * the size sweep, at every size after its median hit the step limit WALL_STOP_SIZES times in a row.
 */
export function* runExperiment(
  config: ExperimentConfig,
  findAlgorithm: (id: string) => Algorithm | undefined,
  hooks: ExperimentHooks = {},
): Generator<ExperimentRow> {
  const algorithms = config.series.map((s) => {
    const algorithm = findAlgorithm(s.algorithmId)
    if (!algorithm) throw new Error(`Unknown algorithm "${s.algorithmId}"`)
    if (!algorithm.supports(s.k)) throw new Error(`"${s.algorithmId}" does not support ${s.k} tables`)
    return algorithm
  })
  const exact = config.series.some((_, s) => algorithms[s].oneSided) ? findAlgorithm(CROSS_CHECK.algorithmId) : undefined
  const cappedInARow = config.series.map(() => 0)
  const stopped = config.series.map(() => false)
  for (const { n, degree } of experimentPoints(config)) {
    const active = config.series.map(
      (_, s) => !stopped[s] && n <= (algorithms[s].maxGuests ?? Number.POSITIVE_INFINITY),
    )
    const skipped = active.filter((a) => !a).length * config.samples
    if (skipped) hooks.onSkip?.(skipped)
    const pointRows: ExperimentRow[][] = config.series.map(() => [])
    for (let i = 0; i < config.samples; i++) {
      const seed = config.baseSeed + i
      const wedding = generateWedding({ n, averageDegree: degree, seed, structure: config.structure })
      // Every run on this wedding by (algorithm, heuristic, tables): a checker that is also a series
      // of this experiment reuses the series' verdict instead of running twice.
      const verdicts = new Map<string, SolverResult>()
      const runKey = (id: string, heuristic: boolean, k: number) => `${id}|${heuristic}|${k}`
      const summaries: (RunSummary | null)[] = config.series.map((series, s) => {
        if (!active[s]) return null
        const heuristic = series.heuristic ?? config.heuristic
        // `ms` includes any setup the run does (e.g. the eigendecomposition); `events` never does.
        const summary = runToEnd(algorithms[s], wedding, series.k, { heuristic, stepLimit: config.stepLimit })
        verdicts.set(runKey(series.algorithmId, Boolean(heuristic && algorithms[s].usesHeuristic), series.k), summary.result)
        return summary
      })
      for (let s = 0; s < config.series.length; s++) {
        const summary = summaries[s]
        if (!summary) continue
        const setup = algorithms[s].setupCost?.(wedding) ?? 0
        // A stuck verdict says nothing about existence: settle it with an exact method (not timed).
        const crossCheck =
          summary.result === 'stuck' && exact
            ? runToEnd(exact, wedding, config.series[s].k, {
                heuristic: CROSS_CHECK.heuristic,
                stepLimit: config.stepLimit,
              }).result
            : null
        // A `none` is a claim about every possible seating: re-check it with independent code.
        let negativeCheck: SolverResult | null = null
        if (summary.result === 'none' && config.checkNegatives && !algorithms[s].oneSided) {
          const checker = negativeCheckerFor(config.series[s].algorithmId)
          const key = runKey(checker.algorithmId, checker.heuristic, config.series[s].k)
          negativeCheck = verdicts.get(key) ?? null
          if (negativeCheck === null) {
            const check = runToEnd(findAlgorithm(checker.algorithmId)!, wedding, config.series[s].k, {
              heuristic: checker.heuristic,
              stepLimit: config.stepLimit,
            })
            if (check.result === 'found' && !isValidSeatingPlan(wedding, check.plan, config.series[s].k)) {
              throw new Error(`${checker.algorithmId} returned an invalid plan (n=${n}, seed=${seed}, d=${degree})`)
            }
            negativeCheck = check.result
            verdicts.set(key, negativeCheck)
          }
        }
        const row: ExperimentRow = {
          n,
          degree,
          seed,
          series: s,
          events: summary.events,
          undos: summary.undos,
          splits: summary.splits,
          setup,
          iterations: summary.iterations,
          crossCheck,
          negativeCheck,
          ms: summary.ms,
          result: summary.result,
        }
        pointRows[s].push(row)
        yield row
      }
    }
    if (config.stopAfterWall && config.sweep === 'size') {
      for (let s = 0; s < config.series.length; s++) {
        if (!active[s]) continue
        cappedInARow[s] = isMedianCapped(pointRows[s]) ? cappedInARow[s] + 1 : 0
        if (cappedInARow[s] >= WALL_STOP_SIZES) stopped[s] = true
      }
    }
    hooks.onPoint?.(config.sweep === 'degree' ? degree : n)
  }
}

/**
 * Where a step-based series hits the wall: the smallest x whose median is capped by the step
 * limit, and the largest measured x below it (where the median run still finishes).
 */
export interface Wall {
  /** Smallest size whose median hit the step limit; null if none did. */
  wall: number | null
  /** Largest size below the wall with a finished median; null if the first size is already capped. */
  finishesUpTo: number | null
  /** Largest size measured for this series. */
  lastMeasured: number | null
}

export function findWall(points: Pick<MedianPoint, 'n' | 'capped'>[]): Wall {
  const sorted = [...points].sort((a, b) => a.n - b.n)
  const first = sorted.find((p) => p.capped)
  const below = sorted.filter((p) => !p.capped && (first === undefined || p.n < first.n))
  return {
    wall: first?.n ?? null,
    finishesUpTo: below.length ? below[below.length - 1].n : null,
    lastMeasured: sorted.length ? sorted[sorted.length - 1].n : null,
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

/** Median number of events per size (or per average degree in the difficulty sweep), for each series. */
export function medians(rows: ExperimentRow[], seriesCount: number, sweep: Sweep = 'size'): MedianPoint[][] {
  return Array.from({ length: seriesCount }, (_, s) => {
    const bySize = new Map<number, ExperimentRow[]>()
    for (const row of rows) {
      if (row.series !== s) continue
      const x = xOf(row, sweep)
      const list = bySize.get(x) ?? []
      list.push(row)
      bySize.set(x, list)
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
    config.sweep === 'degree'
      ? `# difficulty sweep: n = ${config.maxN}; average feuds per guest ${DEGREE_SWEEP.join(', ')}; weddings per point: ${config.samples}; seeds: ${config.baseSeed}..${config.baseSeed + config.samples - 1}`
      : `# sizes: ${config.minN}..${config.maxN} step ${config.sizeStep}; weddings per size: ${config.samples}; seeds: ${config.baseSeed}..${config.baseSeed + config.samples - 1}`,
    `# average feuds per guest: ${config.sweep === 'degree' ? 'see degree column' : `${config.averageDegree} (hard)`}; structure: ${config.structure}; heuristic: ${config.heuristic}; step limit: ${config.stepLimit}`,
    `# series: ${config.series.map(seriesLabel).join('; ')} (+dsatur: heuristic on for that series)`,
    `# stop after wall: ${config.stopAfterWall && config.sweep === 'size' ? `yes; a series is not run at larger sizes once its median hit the step limit at ${WALL_STOP_SIZES} sizes in a row (those runs are absent)` : 'no'}; methods with a size cap (spectral ordering: ${SPECTRAL_MAX_GUESTS}) are not run above it`,
    `# capped=true: the run hit the step limit, so its events are a lower bound, not a finished count`,
    `# setup: one-off work before the first step (Jacobi rotations of the eigendecomposition, each O(n) operations; 0 for methods without setup); not included in events; ms includes its time`,
    `# stuck: a one-sided method (gradient flow) stopped without a plan; it says nothing about whether one exists`,
    `# negative_check: ${config.checkNegatives ? 'every none of an exact method re-checked by an independent exact method (divideAndConquer; for divideAndConquer itself, backtracking with heuristic), same step limit' : 'off'}; none = agrees, limit = could not be checked, found = disagreement (a verified plan)`,
    `# cross_check: verdict of ${CROSS_CHECK.algorithmId} (heuristic ${CROSS_CHECK.heuristic}, same step limit) on every stuck run; found = a plan existed and was missed`,
    'n,seed,algorithm,structure,events,undos,splits,setup,ms,result,capped,degree,iterations,cross_check,negative_check',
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
        r.degree,
        r.iterations,
        r.crossCheck ?? '',
        r.negativeCheck ?? '',
      ].join(','),
    ),
  ]
  return lines.join('\n') + '\n'
}

/** Median setup work per series (0 for series whose algorithm has no setup). */
export function medianSetup(rows: ExperimentRow[], seriesCount: number): number[] {
  return Array.from({ length: seriesCount }, (_, s) => median(rows.filter((r) => r.series === s).map((r) => r.setup)) || 0)
}

/** Outcomes of a one-sided method at one x (size or average degree). */
export interface FlowOutcome {
  x: number
  runs: number
  found: number
  stuck: number
  limit: number
  /** Median integration steps among runs that finished (found or stuck); NaN if none. */
  medianIterations: number
  /** Stuck runs the exact method settled: a plan existed (missed), none existed, or undecided. */
  stuckSolvable: number
  stuckUnsolvable: number
  stuckUnknown: number
}

export function flowOutcomes(rows: ExperimentRow[], series: number, sweep: Sweep): FlowOutcome[] {
  const byX = new Map<number, ExperimentRow[]>()
  for (const row of rows) {
    if (row.series !== series) continue
    const x = xOf(row, sweep)
    byX.set(x, [...(byX.get(x) ?? []), row])
  }
  return [...byX.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([x, list]) => {
      const stuck = list.filter((r) => r.result === 'stuck')
      return {
        x,
        runs: list.length,
        found: list.filter((r) => r.result === 'found').length,
        stuck: stuck.length,
        limit: list.filter((r) => r.result === 'limit').length,
        medianIterations: median(list.filter((r) => r.result !== 'limit').map((r) => r.iterations)),
        stuckSolvable: stuck.filter((r) => r.crossCheck === 'found').length,
        stuckUnsolvable: stuck.filter((r) => r.crossCheck === 'none').length,
        stuckUnknown: stuck.filter((r) => r.crossCheck !== 'found' && r.crossCheck !== 'none').length,
      }
    })
}

/** The hardness peak of one series in the difficulty sweep, and how steep it is on each side. */
export interface HardnessPeak {
  /** Average degree with the highest median (the first capped one when the limit cut it off). */
  peak: number
  median: number
  /** Degrees whose median hit the step limit: the peak lies somewhere in [from, to]. Null if none. */
  capped: { from: number; to: number } | null
  /** Median at the peak divided by the median one degree below / above (when measured). */
  left: { d: number; ratio: number; lowerBound: boolean } | null
  right: { d: number; ratio: number; lowerBound: boolean } | null
}

/**
 * Locates the peak of a difficulty sweep. Capped medians are lower bounds, so with any capped
 * degree the peak is only known to lie in the capped range, and every ratio that involves a
 * capped median is a lower bound ("at least").
 */
export function hardnessPeak(points: Pick<MedianPoint, 'n' | 'median' | 'capped'>[], span = 1): HardnessPeak | null {
  const sorted = [...points].filter((p) => Number.isFinite(p.median)).sort((a, b) => a.n - b.n)
  if (sorted.length === 0) return null
  const cappedPoints = sorted.filter((p) => p.capped)
  let top = sorted[0]
  for (const p of sorted) if (p.median > top.median) top = p
  if (cappedPoints.length) top = cappedPoints[0]
  const at = (d: number) => sorted.find((p) => Math.abs(p.n - d) < 1e-9)
  const side = (d: number) => {
    const other = at(d)
    if (!other || other.median <= 0) return null
    return { d, ratio: top.median / other.median, lowerBound: top.capped && !other.capped }
  }
  return {
    peak: top.n,
    median: top.median,
    capped: cappedPoints.length
      ? { from: cappedPoints[0].n, to: cappedPoints[cappedPoints.length - 1].n }
      : null,
    left: side(top.n - span),
    right: side(cappedPoints.length ? cappedPoints[cappedPoints.length - 1].n + span : top.n + span),
  }
}

/** How the `none` verdicts of one series held up against the independent checker. */
export interface NegativeChecks {
  negatives: number
  /** The checker also found no plan. */
  confirmed: number
  /** The checker hit the step limit (or checking was off). */
  unchecked: number
  /** The checker found a verified plan: the `none` was wrong. */
  disagreements: ExperimentRow[]
}

export function negativeChecks(rows: ExperimentRow[], series: number): NegativeChecks {
  const negatives = rows.filter((r) => r.series === series && r.result === 'none')
  return {
    negatives: negatives.length,
    confirmed: negatives.filter((r) => r.negativeCheck === 'none').length,
    unchecked: negatives.filter((r) => r.negativeCheck !== 'none' && r.negativeCheck !== 'found').length,
    disagreements: negatives.filter((r) => r.negativeCheck === 'found'),
  }
}
