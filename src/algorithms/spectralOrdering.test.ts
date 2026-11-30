import { describe, expect, it } from 'vitest'
import { generateByDifficulty, generateWedding, STRUCTURES } from '../model/generator'
import { fiedlerOrder, spectrumOf } from '../model/spectral'
import type { Wedding } from '../model/types'
import { backtracking } from './backtracking'
import { runToEnd } from './runner'
import { spectralOrdering } from './spectralOrdering'
import { twoTables } from './twoTables'
import { isValidSeatingPlan } from './verify'

/** The same samples as the existing cross-checks: 200 random weddings, then structured ones. */
function randomWeddings(count: number, seedOffset = 0): Wedding[] {
  return Array.from({ length: count }, (_, i) => {
    const seed = seedOffset + i
    const n = 4 + (seed % 20)
    const averageDegree = [0.5, 1, 1.5, 2, 3][seed % 5]
    return generateWedding({ n, averageDegree, seed })
  })
}

describe('spectral ordering', () => {
  it('agrees with propagation and backtracking with 2 tables on 200 random weddings', () => {
    for (const wedding of randomWeddings(200)) {
      const expected = runToEnd(twoTables, wedding, 2).result
      expect(runToEnd(spectralOrdering, wedding, 2).result).toBe(expected)
      expect(runToEnd(spectralOrdering, wedding, 2, { heuristic: true }).result).toBe(expected)
    }
  })

  it('gives the same verdict as backtracking on 300 small weddings of every structure (k = 2, 3, 4)', () => {
    const counts = { found: 0, none: 0 }
    for (let i = 0; i < 300; i++) {
      const structure = STRUCTURES[i % 3]
      const k = 2 + (Math.floor(i / 3) % 3)
      const n = 6 + (i % 9)
      const averageDegree = [1.5, 2.5, 3.5, 4.7, 6][i % 5]
      const wedding = generateWedding({ n, averageDegree, seed: 20_000 + i, structure })
      const expected = runToEnd(backtracking, wedding, k).result
      for (const heuristic of [false, true]) {
        const actual = runToEnd(spectralOrdering, wedding, k, { heuristic })
        expect(actual.result, `${structure} n=${n} k=${k} heuristic=${heuristic}`).toBe(expected)
        if (actual.result === 'found') expect(isValidSeatingPlan(wedding, actual.plan, k)).toBe(true)
      }
      counts[expected as 'found' | 'none']++
    }
    expect(counts.found).toBeGreaterThan(50)
    expect(counts.none).toBeGreaterThan(50)
  })

  it('decides guests in Fiedler order and seats the first of them at table 1', () => {
    const wedding = generateByDifficulty(20, 'hard', 3)
    const order = fiedlerOrder(wedding)
    const seats: number[] = []
    for (const event of spectralOrdering.run(wedding, 3, { stepLimit: 500 })) {
      if (event.type === 'seat') {
        if (seats.length === 0) expect(event.table).toBe(1)
        seats.push(event.guest)
      }
      if (event.type === 'unseat') break
    }
    expect(seats).toEqual(order.slice(0, seats.length))
    expect(seats.length).toBeGreaterThan(3)
  })

  it('respects the step limit and reports the eigendecomposition apart from the steps', () => {
    const wedding = generateByDifficulty(40, 'hard', 3)
    const summary = runToEnd(spectralOrdering, wedding, 3, { stepLimit: 1000 })
    expect(summary.result).toBe('limit')
    expect(summary.events).toBe(1000)
    expect(spectralOrdering.setupCost!(wedding)).toBe(spectrumOf(wedding).rotations)
    expect(spectralOrdering.setupCost!(wedding)).toBeGreaterThan(0)
    expect(backtracking.setupCost).toBeUndefined()
  })
})
