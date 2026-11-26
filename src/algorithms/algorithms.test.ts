import { describe, expect, it } from 'vitest'
import { generateByDifficulty, generateWedding } from '../model/generator'
import { makeWedding, type Wedding } from '../model/types'
import { backtracking } from './backtracking'
import type { Algorithm, SolverEvent } from './events'
import { ALGORITHMS, defaultAlgorithmFor, findAlgorithm } from './registry'
import { runToEnd } from './runner'
import { greedy } from './TEMPLATE'
import { twoTables } from './twoTables'
import { isValidSeatingPlan } from './verify'

function randomWeddings(count: number, seedOffset = 0): Wedding[] {
  return Array.from({ length: count }, (_, i) => {
    const seed = seedOffset + i
    const n = 4 + (seed % 20)
    const averageDegree = [0.5, 1, 1.5, 2, 3][seed % 5]
    return generateWedding({ n, averageDegree, seed })
  })
}

const allGuestsFeuding = makeWedding(['A', 'B', 'C', 'D'], [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]])

describe('twoTables and backtracking agree with 2 tables', () => {
  it('gives the same verdict on 200 random weddings', () => {
    const weddings = randomWeddings(200)
    let found = 0
    for (const wedding of weddings) {
      const fast = runToEnd(twoTables, wedding, 2).result
      expect(runToEnd(backtracking, wedding, 2).result).toBe(fast)
      expect(runToEnd(backtracking, wedding, 2, { heuristic: true }).result).toBe(fast)
      if (fast === 'found') found++
    }
    // The sample must contain both answers for the comparison to mean anything.
    expect(found).toBeGreaterThan(20)
    expect(found).toBeLessThan(180)
  })
})

describe('every seating plan an algorithm returns passes verify', () => {
  const candidates: Algorithm[] = [...ALGORITHMS, greedy]
  for (const algorithm of candidates) {
    it(algorithm.id, () => {
      const weddings = [
        ...randomWeddings(60, 1000),
        ...[1, 2, 3, 4, 5].map((seed) => generateByDifficulty(25, 'easy', seed)),
        ...[1, 2, 3, 4, 5].map((seed) => generateByDifficulty(25, 'hard', seed)),
      ]
      for (const wedding of weddings) {
        for (const k of [2, 3, 4]) {
          if (!algorithm.supports(k)) continue
          const summary = runToEnd(algorithm, wedding, k)
          if (summary.result === 'found') expect(isValidSeatingPlan(wedding, summary.plan, k)).toBe(true)
        }
      }
    })
  }
})

describe('backtracking', () => {
  it('answers none for 4 guests who all feud with each other and 3 tables', () => {
    expect(runToEnd(backtracking, allGuestsFeuding, 3).result).toBe('none')
    expect(runToEnd(backtracking, allGuestsFeuding, 3, { heuristic: true }).result).toBe('none')
  })

  it('finds a plan for the same 4 guests with 4 tables', () => {
    const summary = runToEnd(backtracking, allGuestsFeuding, 4)
    expect(summary.result).toBe('found')
    expect(isValidSeatingPlan(allGuestsFeuding, summary.plan, 4)).toBe(true)
  })

  it('always seats the first guest at table 1', () => {
    const first = backtracking.run(generateByDifficulty(20, 'hard', 3), 3).next().value as SolverEvent
    expect(first).toEqual({ type: 'seat', guest: 0, table: 1 })
  })

  it('stops with limit when the step limit is reached', () => {
    const wedding = generateByDifficulty(40, 'impossible', 1)
    const summary = runToEnd(backtracking, wedding, 3, { stepLimit: 1000 })
    expect(summary.result).toBe('limit')
    expect(summary.events).toBe(1000)
  })

  it('agrees with and without the heuristic for 3 tables', () => {
    for (let seed = 0; seed < 30; seed++) {
      const wedding = generateByDifficulty(18, 'hard', seed)
      expect(runToEnd(backtracking, wedding, 3, { heuristic: true }).result).toBe(
        runToEnd(backtracking, wedding, 3).result,
      )
    }
  })

  it('undoes many times on some hard weddings with 40 guests', () => {
    const undos = [1, 2, 3, 4, 5, 6, 7, 8].map(
      (seed) => runToEnd(backtracking, generateByDifficulty(40, 'hard', seed), 3, { stepLimit: 200_000 }).undos,
    )
    expect(Math.max(...undos)).toBeGreaterThan(1000)
  })

  it('handles a wedding with no guests', () => {
    expect(runToEnd(backtracking, makeWedding([], []), 3).result).toBe('found')
  })
})

describe('twoTables', () => {
  it('never undoes and reports the conflict that proves there is no plan', () => {
    const triangle = makeWedding(['A', 'B', 'C'], [[0, 1], [1, 2], [0, 2]])
    const events = [...twoTables.run(triangle, 2)]
    expect(events.some((e) => e.type === 'unseat')).toBe(false)
    expect(events.at(-2)?.type).toBe('conflict')
    expect(events.at(-1)).toEqual({ type: 'done', result: 'none' })
  })

  it('emits at most n seat events (linear time)', () => {
    const wedding = generateByDifficulty(60, 'easy', 4)
    const events = [...twoTables.run(wedding, 2)]
    expect(events.filter((e) => e.type === 'seat').length).toBeLessThanOrEqual(60)
  })

  it('only supports 2 tables', () => {
    expect(twoTables.supports(2)).toBe(true)
    expect(twoTables.supports(3)).toBe(false)
  })
})

describe('registry', () => {
  it('has unique ids and finds algorithms by id', () => {
    const ids = ALGORITHMS.map((a) => a.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(findAlgorithm('backtracking')).toBe(backtracking)
    expect(findAlgorithm('nope')).toBeUndefined()
  })

  it('picks a supporting default for each k', () => {
    for (const k of [2, 3, 4]) expect(defaultAlgorithmFor(k).supports(k)).toBe(true)
  })
})
