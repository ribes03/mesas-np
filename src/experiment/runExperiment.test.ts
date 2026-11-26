import { describe, expect, it } from 'vitest'
import { ALGORITHMS, findAlgorithm } from '../algorithms/registry'
import {
  DEFAULT_EXPERIMENT,
  defaultSeries,
  experimentCsv,
  experimentSizes,
  median,
  medians,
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
    expect(csv[header]).toBe('n,seed,algorithm,events,undos,ms,result')
    expect(csv[header + 1]).toMatch(/^6,1,propagation k=2,\d+,0,[\d.]+,(found|none)$/)
    expect(csv).toHaveLength(header + 1 + rows.length)
  })

  it('rejects series an algorithm cannot run', () => {
    const bad = { ...config, series: [{ algorithmId: 'propagation', k: 3 }] }
    expect(() => [...runExperiment(bad, findAlgorithm)]).toThrow(/does not support/)
  })
})
