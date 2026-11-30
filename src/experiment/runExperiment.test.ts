import { describe, expect, it } from 'vitest'
import type { Algorithm } from '../algorithms/events'
import { ALGORITHMS, findAlgorithm } from '../algorithms/registry'
import {
  isMedianCapped,
  DEFAULT_EXPERIMENT,
  defaultSeries,
  experimentCsv,
  experimentSizes,
  median,
  medians,
  medianSetup,
  flowOutcomes,
  DEGREE_SWEEP,
  findWall,
  hardnessPeak,
  negativeChecks,
  seriesLabel,
  runExperiment,
  totalRuns,
  type ExperimentConfig,
} from './runExperiment'

const config: ExperimentConfig = {
  ...DEFAULT_EXPERIMENT,
  maxN: 24,
  samples: 5,
  series: [
    { algorithmId: 'propagation', k: 2 },
    { algorithmId: 'backtracking', k: 3 },
  ],
}

describe('experiment', () => {
  it('uses sizes 6, 8, ... up to maxN', () => {
    expect(experimentSizes(12)).toEqual([6, 8, 10, 12])
    expect(experimentSizes(13)).toEqual([6, 8, 10, 12])
    expect(experimentSizes(400, 100, 100)).toEqual([100, 200, 300, 400])
    expect(experimentSizes(10, 7, 1)).toEqual([7, 8, 9, 10])
  })

  it('runs backtracking with and without DSATUR as separate series on the same weddings', () => {
    const both: ExperimentConfig = {
      ...config,
      maxN: 30,
      minN: 30,
      samples: 3,
      series: [
        { algorithmId: 'backtracking', k: 3 },
        { algorithmId: 'backtracking', k: 3, heuristic: true },
      ],
    }
    const rows = [...runExperiment(both, findAlgorithm)]
    const plain = rows.filter((r) => r.series === 0)
    const dsatur = rows.filter((r) => r.series === 1)
    expect(plain.map((r) => r.result)).toEqual(dsatur.map((r) => r.result))
    // DSATUR needs far fewer steps on these hard weddings.
    expect(dsatur.reduce((a, r) => a + r.events, 0)).toBeLessThan(plain.reduce((a, r) => a + r.events, 0) / 10)
    expect(seriesLabel(both.series[1])).toBe('backtracking+dsatur k=3')
    expect(experimentCsv(rows, both, '1.0.0')).toContain('\n30,1,backtracking+dsatur k=3,')
  })

  it('stops a series after its median hits the step limit at two sizes in a row', () => {
    const wall: ExperimentConfig = {
      ...config,
      minN: 10,
      maxN: 40,
      sizeStep: 5,
      samples: 3,
      stepLimit: 3000,
      series: [
        { algorithmId: 'backtracking', k: 3 },
        { algorithmId: 'backtracking', k: 3, heuristic: true },
      ],
    }
    let skipped = 0
    const points: number[] = []
    const rows = [...runExperiment(wall, findAlgorithm, { onSkip: (r) => (skipped += r), onPoint: (x) => points.push(x) })]
    expect(points).toEqual([10, 15, 20, 25, 30, 35, 40])
    const plain = medians(rows, 2)[0]
    const w = findWall(plain)
    expect(w.wall).not.toBeNull()
    // Two capped sizes, then nothing: the larger sizes were skipped.
    const capped = plain.filter((p) => p.capped).map((p) => p.n)
    expect(capped).toEqual([w.wall!, w.wall! + 5])
    expect(plain.at(-1)!.n).toBe(w.wall! + 5)
    expect(rows.length + skipped).toBe(totalRuns(wall))
    expect(skipped).toBeGreaterThan(0)
    // DSATUR kept running to the end.
    expect(medians(rows, 2)[1].at(-1)!.n).toBe(40)
    expect(experimentCsv(rows, wall, '1.0.0')).toContain('# stop after wall: yes')
    // Without the option every run happens.
    expect([...runExperiment({ ...wall, stopAfterWall: false }, findAlgorithm)]).toHaveLength(totalRuns(wall))
  })

  it('does not run spectral ordering above its size cap', () => {
    const big: ExperimentConfig = {
      ...config,
      minN: 118,
      maxN: 122,
      sizeStep: 4,
      samples: 1,
      averageDegree: 2,
      series: [{ algorithmId: 'spectralOrdering', k: 3 }, { algorithmId: 'divideAndConquer', k: 3 }],
    }
    let skipped = 0
    const rows = [...runExperiment(big, findAlgorithm, { onSkip: (r) => (skipped += r) })]
    expect(rows.filter((r) => r.series === 0).map((r) => r.n)).toEqual([118])
    expect(rows.filter((r) => r.series === 1).map((r) => r.n)).toEqual([118, 122])
    expect(skipped).toBe(1)
  })

  it('finds the wall: the first capped median, and the last finished size below it', () => {
    const p = (n: number, capped: boolean) => ({ n, capped })
    expect(findWall([p(6, false), p(8, false), p(10, true), p(12, false), p(14, true)])).toEqual({
      wall: 10,
      finishesUpTo: 8,
      lastMeasured: 14,
    })
    expect(findWall([p(6, false), p(8, false)])).toEqual({ wall: null, finishesUpTo: 8, lastMeasured: 8 })
    expect(findWall([p(6, true)])).toEqual({ wall: 6, finishesUpTo: null, lastMeasured: 6 })
  })

  it('defaults to propagation with 2 tables and backtracking with 3', () => {
    // Other registered algorithms may add their own series; these two must always be there.
    const series = defaultSeries(ALGORITHMS)
    expect(series).toContainEqual({ algorithmId: 'propagation', k: 2 })
    expect(series).toContainEqual({ algorithmId: 'backtracking', k: 3 })
  })

  it('produces one row per size, wedding and series, deterministically except for time', () => {
    const strip = (rows: ReturnType<typeof run>) => rows.map(({ ms: _ms, ...rest }) => rest)
    const run = () => [...runExperiment(config, findAlgorithm)]
    const rows = run()
    expect(rows).toHaveLength(totalRuns(config))
    expect(strip(rows)).toEqual(strip(run()))
  })

  it('shows backtracking growing much faster than propagation', () => {
    const points = medians([...runExperiment(config, findAlgorithm)], 2)
    const propagation = points[0].at(-1)!.median
    const backtracking = points[1].at(-1)!.median
    expect(propagation).toBeLessThanOrEqual(24 + 2)
    expect(backtracking).toBeGreaterThan(10 * propagation)
  })

  it('computes medians', () => {
    expect(median([3, 1, 2])).toBe(2)
    expect(median([4, 1, 2, 3])).toBe(2.5)
    expect(median([])).toBeNaN()
  })

  it('writes a CSV with parameters, version and the required columns', () => {
    const rows = [...runExperiment({ ...config, maxN: 6, samples: 1 }, findAlgorithm)]
    const csv = experimentCsv(rows, config, '1.2.3').trim().split('\n')
    expect(csv[1]).toBe('# app version: 1.2.3')
    const header = csv.findIndex((l) => !l.startsWith('#'))
    expect(csv[header]).toBe(
      'n,seed,algorithm,structure,events,undos,splits,setup,ms,result,capped,degree,iterations,cross_check,negative_check',
    )
    expect(csv[header + 1]).toMatch(/^6,1,propagation k=2,random,\d+,0,0,0,[\d.]+,(found,false,4.7,0,,|none,false,4.7,0,,none)$/)
    expect(csv).toHaveLength(header + 1 + rows.length)
  })

  it('marks capped runs in the CSV', () => {
    const tiny = { ...config, maxN: 20, samples: 2, stepLimit: 50, series: [{ algorithmId: 'backtracking', k: 3 }] }
    const rows = [...runExperiment(tiny, findAlgorithm)]
    const lines = experimentCsv(rows, tiny, '1.0.0').trim().split('\n')
    expect(lines.some((l) => l.startsWith('# capped=true'))).toBe(true)
    const capped = lines.filter((l) => l.includes(',limit,true,'))
    expect(capped.length).toBe(rows.filter((r) => r.result === 'limit').length)
    expect(capped.length).toBeGreaterThan(0)
    expect(lines.some((l) => /,(found|none),true,/.test(l))).toBe(false)
  })

  it('flags a size whose median hit the step limit', () => {
    const tiny = { ...config, maxN: 30, samples: 5, stepLimit: 2000, series: [{ algorithmId: 'backtracking', k: 3 }] }
    const points = medians([...runExperiment(tiny, findAlgorithm)], 1)[0]
    expect(points[0].capped).toBe(false)
    expect(points.at(-1)!.capped).toBe(true)
    for (const p of points) expect(p.capped).toBe(p.limited >= 3) // 5 runs: the middle one is capped
  })

  it('runs the chosen structure and records splits', () => {
    const clustered: ExperimentConfig = {
      ...config,
      maxN: 16,
      samples: 2,
      structure: 'clustered',
      series: [
        { algorithmId: 'backtracking', k: 3 },
        { algorithmId: 'divideAndConquer', k: 3 },
      ],
    }
    const rows = [...runExperiment(clustered, findAlgorithm)]
    const csv = experimentCsv(rows, clustered, '1.0.0')
    expect(csv).toContain('structure: clustered')
    expect(csv).toMatch(/\n6,1,divideAndConquer k=3,clustered,/)
    expect(rows.filter((r) => r.series === 0).every((r) => r.splits === 0)).toBe(true)
    expect(rows.filter((r) => r.series === 1).some((r) => r.splits > 0)).toBe(true)
  })

  it('keeps the default chart: random weddings, propagation k=2 and backtracking k=3 only', () => {
    expect(DEFAULT_EXPERIMENT.structure).toBe('random')
    const series = defaultSeries(ALGORITHMS)
    expect(series).toContainEqual({ algorithmId: 'propagation', k: 2 })
    expect(series).toContainEqual({ algorithmId: 'backtracking', k: 3 })
    expect(series.some((s) => s.algorithmId === 'divideAndConquer')).toBe(false)
  })

  it('counts the eigendecomposition of spectral ordering apart from its steps', () => {
    const spectral: ExperimentConfig = {
      ...config,
      maxN: 12,
      samples: 2,
      series: [
        { algorithmId: 'backtracking', k: 3 },
        { algorithmId: 'spectralOrdering', k: 3 },
      ],
    }
    const rows = [...runExperiment(spectral, findAlgorithm)]
    expect(rows.filter((r) => r.series === 0).every((r) => r.setup === 0)).toBe(true)
    expect(rows.filter((r) => r.series === 1).every((r) => r.setup > 0)).toBe(true)
    // Steps are seat/unseat events only: the same counting as plain backtracking.
    for (const r of rows.filter((r) => r.series === 1)) expect(r.events).toBeGreaterThanOrEqual(r.n)
    const [plain, ordered] = medianSetup(rows, 2)
    expect(plain).toBe(0)
    expect(ordered).toBeGreaterThan(0)
    expect(experimentCsv(rows, spectral, '1.0.0')).toContain('# setup: one-off work')
    expect(defaultSeries(ALGORITHMS).some((s) => s.algorithmId === 'spectralOrdering')).toBe(false)
  })

  it('cross-checks every stuck gradient-flow run with an exact method and counts the misses', () => {
    const flow: ExperimentConfig = {
      ...config,
      maxN: 20,
      samples: 15,
      series: [{ algorithmId: 'gradientFlow', k: 3 }],
    }
    const rows = [...runExperiment(flow, findAlgorithm)]
    const stuck = rows.filter((r) => r.result === 'stuck')
    expect(stuck.length).toBeGreaterThan(0)
    expect(stuck.every((r) => r.crossCheck !== null)).toBe(true)
    expect(rows.filter((r) => r.result !== 'stuck').every((r) => r.crossCheck === null)).toBe(true)
    expect(rows.every((r) => r.result !== 'none')).toBe(true)
    // Hard n = 18, seed 12 is solvable, yet the flow gets stuck there.
    expect(rows.find((r) => r.n === 18 && r.seed === 12)).toMatchObject({ result: 'stuck', crossCheck: 'found' })
    const outcomes = flowOutcomes(rows, 0, 'size')
    expect(outcomes.map((o) => o.x)).toEqual(experimentSizes(20))
    for (const o of outcomes) {
      expect(o.found + o.stuck + o.limit).toBe(o.runs)
      expect(o.stuckSolvable + o.stuckUnsolvable + o.stuckUnknown).toBe(o.stuck)
    }
    expect(outcomes.reduce((a, o) => a + o.stuckSolvable, 0)).toBeGreaterThan(0)
    expect(experimentCsv(rows, flow, '1.0.0')).toMatch(/\n18,12,gradientFlow k=3,random,\d+,\d+,0,0,[\d.]+,stuck,false,4.7,\d+,found,\n/)
  })

  it('sweeps the average degree at a fixed size', () => {
    const sweep: ExperimentConfig = {
      ...config,
      maxN: 12,
      samples: 2,
      sweep: 'degree',
      series: [{ algorithmId: 'backtracking', k: 3 }],
    }
    const rows = [...runExperiment(sweep, findAlgorithm)]
    expect(rows.length).toBe(totalRuns(sweep))
    expect(rows.every((r) => r.n === 12)).toBe(true)
    expect([...new Set(rows.map((r) => r.degree))]).toEqual(DEGREE_SWEEP)
    expect(medians(rows, 1, 'degree')[0].map((p) => p.n)).toEqual(DEGREE_SWEEP)
    expect(experimentCsv(rows, sweep, '1.0.0')).toContain('# difficulty sweep: n = 12')
  })

  it('places the hardness peak and measures the climb on each side', () => {
    const p = (n: number, median: number, capped = false) => ({ n, median, capped })
    const curve = [p(3, 10), p(3.5, 40), p(4, 100), p(4.5, 1000), p(5, 200), p(5.5, 50)]
    expect(hardnessPeak(curve)).toEqual({
      peak: 4.5,
      median: 1000,
      capped: null,
      left: { d: 3.5, ratio: 25, lowerBound: false },
      right: { d: 5.5, ratio: 20, lowerBound: false },
    })
    // Cut off by the limit: the peak is only known to lie in the capped range; ratios are lower bounds.
    const cut = hardnessPeak([p(3, 10), p(4, 100), p(4.5, 5000, true), p(5, 5000, true), p(6, 50)])!
    expect(cut.capped).toEqual({ from: 4.5, to: 5 })
    expect(cut.left).toBeNull()
    expect(cut.right).toEqual({ d: 6, ratio: 100, lowerBound: true })
    expect(hardnessPeak([])).toBeNull()
  })

  it('finds the peak of backtracking near the threshold in a real sweep', () => {
    const sweep: ExperimentConfig = {
      ...config,
      maxN: 26,
      samples: 10,
      sweep: 'degree',
      series: [{ algorithmId: 'backtracking', k: 3 }],
    }
    const peak = hardnessPeak(medians([...runExperiment(sweep, findAlgorithm)], 1, 'degree')[0])!
    expect(peak.peak).toBeGreaterThanOrEqual(3.5)
    expect(peak.peak).toBeLessThanOrEqual(5.5)
    expect(peak.left!.ratio).toBeGreaterThan(1)
    expect(peak.right!.ratio).toBeGreaterThan(1)
  })

  it('re-checks every none with an independent exact method, reusing a series that already ran it', () => {
    const both: ExperimentConfig = {
      ...config,
      maxN: 30,
      minN: 20,
      samples: 6,
      series: [
        { algorithmId: 'backtracking', k: 3 },
        { algorithmId: 'divideAndConquer', k: 3 },
        { algorithmId: 'backtracking', k: 3, heuristic: true },
      ],
    }
    const rows = [...runExperiment(both, findAlgorithm)]
    const negatives = rows.filter((r) => r.result === 'none')
    expect(negatives.length).toBeGreaterThan(10)
    // Small weddings: every negative is confirmed, none disagrees.
    expect(negatives.every((r) => r.negativeCheck === 'none')).toBe(true)
    expect(rows.filter((r) => r.result !== 'none').every((r) => r.negativeCheck === null)).toBe(true)
    for (let s = 0; s < 3; s++) {
      const c = negativeChecks(rows, s)
      expect(c.confirmed + c.unchecked + c.disagreements.length).toBe(c.negatives)
      expect(c.disagreements).toEqual([])
    }
    // Checking off: no column value.
    const off = [...runExperiment({ ...both, checkNegatives: false }, findAlgorithm)]
    expect(off.every((r) => r.negativeCheck === null)).toBe(true)
  })

  it('reports a wrong "no plan" as a disagreement', () => {
    // A broken method that always claims there is no plan.
    const liar: Algorithm = {
      ...findAlgorithm('backtracking')!,
      id: 'liar',
      *run() {
        yield { type: 'done', result: 'none' }
      },
    }
    const find = (id: string) => (id === 'liar' ? liar : findAlgorithm(id))
    const easy: ExperimentConfig = { ...config, maxN: 12, samples: 3, averageDegree: 1.5, series: [{ algorithmId: 'liar', k: 3 }] }
    const rows = [...runExperiment(easy, find)]
    const c = negativeChecks(rows, 0)
    expect(c.negatives).toBe(rows.length)
    expect(c.disagreements.length).toBe(rows.length)
    expect(experimentCsv(rows, easy, '1.0.0')).toMatch(/\n12,3,liar k=3,random,0,0,0,0,[\d.]+,none,false,1.5,0,,found\n/)
  })

  it('rejects series an algorithm cannot run', () => {
    const bad = { ...config, series: [{ algorithmId: 'propagation', k: 3 }] }
    expect(() => [...runExperiment(bad, findAlgorithm)]).toThrow(/does not support/)
  })
})

describe('isMedianCapped', () => {
  const run = (events: number, capped = false) => ({ events, result: capped ? ('limit' as const) : ('none' as const) })

  it('is false when no run hit the limit', () => {
    expect(isMedianCapped([run(1), run(2), run(3)])).toBe(false)
  })

  it('looks at the middle run for an odd count', () => {
    expect(isMedianCapped([run(1), run(2), run(100, true)])).toBe(false)
    expect(isMedianCapped([run(1), run(100, true), run(100, true)])).toBe(true)
  })

  it('looks at the upper middle run for an even count', () => {
    expect(isMedianCapped([run(1), run(2), run(3), run(100, true)])).toBe(false)
    expect(isMedianCapped([run(1), run(2), run(100, true), run(100, true)])).toBe(true)
  })

  it('treats a capped run as larger than a finished run with the same count', () => {
    expect(isMedianCapped([run(1), run(100), run(100, true)])).toBe(false)
    expect(isMedianCapped([run(100, true), run(100), run(100, true)])).toBe(true)
  })
})
