import { describe, expect, it } from 'vitest'
import { generateByDifficulty, generateWedding, guestNames, STRUCTURES } from '../model/generator'
import { makeWedding, type Wedding } from '../model/types'
import { Player } from '../player/player'
import { backtracking } from './backtracking'
import { divideAndConquer } from './divideAndConquer'
import type { SolverEvent } from './events'
import { runToEnd } from './runner'
import { isValidSeatingPlan } from './verify'

/** Places several weddings side by side, with no feuds between them. */
function disjointUnion(parts: Wedding[]): Wedding {
  const pairs: [number, number][] = []
  let offset = 0
  for (const part of parts) {
    for (const f of part.feuds) pairs.push([f.a + offset, f.b + offset])
    offset += part.guests.length
  }
  return makeWedding(guestNames(offset), pairs)
}

function smallWeddings(count: number, seedOffset = 0): Wedding[] {
  return Array.from({ length: count }, (_, i) => {
    const seed = seedOffset + i
    const n = 4 + (seed % 11) // 4..14 guests
    const averageDegree = [1, 2, 3, 4, 4.7, 6][seed % 6]
    return generateWedding({ n, averageDegree, seed })
  })
}

describe('divide and conquer', () => {
  it('gives the same verdict as backtracking on 300 small random weddings (k = 2, 3, 4)', () => {
    const weddings = smallWeddings(300)
    const verdicts = { found: 0, none: 0 }
    weddings.forEach((wedding, i) => {
      const k = 2 + (i % 3)
      const expected = runToEnd(backtracking, wedding, k).result
      const actual = runToEnd(divideAndConquer, wedding, k)
      expect(actual.result, `wedding ${i}, k = ${k}`).toBe(expected)
      if (actual.result === 'found') expect(isValidSeatingPlan(wedding, actual.plan, k)).toBe(true)
      verdicts[actual.result as 'found' | 'none']++
    })
    // Both answers must occur, or the comparison would prove little.
    expect(verdicts.found).toBeGreaterThan(50)
    expect(verdicts.none).toBeGreaterThan(50)
  })

  it('gives the same verdict as backtracking on 300 small weddings of every structure (k = 2, 3, 4)', () => {
    const counts = { found: 0, none: 0 }
    for (let i = 0; i < 300; i++) {
      const structure = STRUCTURES[i % 3]
      const k = 2 + (Math.floor(i / 3) % 3)
      const n = 6 + (i % 9) // 6..14 guests
      const averageDegree = [1.5, 2.5, 3.5, 4.7, 6][i % 5]
      const wedding = generateWedding({ n, averageDegree, seed: 20_000 + i, structure })
      const expected = runToEnd(backtracking, wedding, k).result
      const actual = runToEnd(divideAndConquer, wedding, k)
      expect(actual.result, `${structure} n=${n} k=${k} seed=${20_000 + i}`).toBe(expected)
      if (actual.result === 'found') expect(isValidSeatingPlan(wedding, actual.plan, k)).toBe(true)
      counts[actual.result as 'found' | 'none']++
    }
    expect(counts.found).toBeGreaterThan(50)
    expect(counts.none).toBeGreaterThan(30)
  })

  it('replays exactly: the events rebuild the returned plan, and unseating is strictly last-in first-out', () => {
    for (const wedding of smallWeddings(120, 5000)) {
      for (const k of [2, 3]) {
        const summary = runToEnd(divideAndConquer, wedding, k)
        const player = new Player(wedding, k, divideAndConquer.run(wedding, k))
        const stack: number[] = []
        while (player.stepForward()) {
          const event = player.lastEvent() as SolverEvent
          if (event.type === 'seat') stack.push(event.guest)
          if (event.type === 'unseat') expect(stack.pop()).toBe(event.guest) // a branch undoes only its own work
        }
        expect(player.result).toBe(summary.result)
        expect([...player.plan]).toEqual(summary.plan)
        if (summary.result === 'none') expect(player.seated).toBe(0)
      }
    }
  })

  it('leaves no guest of a failed group seated', () => {
    let failures = 0
    for (const wedding of smallWeddings(150, 9000)) {
      const player = new Player(wedding, 3, divideAndConquer.run(wedding, 3))
      const entered: number[][] = [] // groups being solved, innermost last
      while (player.stepForward()) {
        const event = player.lastEvent() as SolverEvent
        if (event.type === 'enterGroup') entered.push(player.activeSplit!.groups[event.index])
        if (event.type === 'leaveGroup') {
          const group = entered.pop()!
          if (!event.solved) {
            failures++
            for (const guest of group) expect(player.plan[guest]).toBe(0)
          }
        }
      }
      expect(entered).toEqual([])
    }
    expect(failures).toBeGreaterThan(0)
  })

  it('solves disjoint groups for the sum of their costs, plus a fixed overhead', () => {
    // Overhead of the top-level split: 1 split + (enterGroup + leaveGroup) per group + 1 join.
    for (const seeds of [[1, 2, 3], [4, 5, 6], [7, 8, 9, 10]]) {
      const parts = seeds.map((seed) => generateByDifficulty(12, 'hard', seed))
      const union = disjointUnion(parts)
      const alone = parts.map((p) => runToEnd(divideAndConquer, p, 3).events)
      const together = runToEnd(divideAndConquer, union, 3)
      const overhead = 2 * parts.length + 2
      expect(together.events).toBeLessThanOrEqual(alone.reduce((a, b) => a + b, 0) + overhead)
      // Backtracking on the same union pays for every combination of the parts' choices.
      expect(runToEnd(backtracking, union, 3).result).toBe(together.result)
    }
  })

  it('fixes the bridge guest of a group without seated enemies to table 1', () => {
    for (let seed = 0; seed < 30; seed++) {
      const wedding = generateByDifficulty(14, 'hard', seed)
      const first = [...divideAndConquer.run(wedding, 3)].find((e) => e.type === 'seat')
      if (first?.type === 'seat') expect(first.table).toBe(1)
    }
    // No feuds at all: every guest is its own group and sits at table 1.
    const lonely = makeWedding(guestNames(5), [])
    expect(runToEnd(divideAndConquer, lonely, 3).plan).toEqual([1, 1, 1, 1, 1])
  })

  it('does not break symmetry for a group next to a seated guest', () => {
    // b (0) is the bridge; w (1) hangs off it; x (2), y (3), z (4) form a triangle touching b.
    // Once b sits at table 1, x may not: the triangle must use tables 2 and 3 for x.
    const wedding = makeWedding(guestNames(5), [[0, 1], [0, 2], [2, 3], [3, 4], [2, 4]])
    const summary = runToEnd(divideAndConquer, wedding, 3)
    expect(summary.result).toBe('found')
    expect(isValidSeatingPlan(wedding, summary.plan, 3)).toBe(true)
  })

  it('emits a split with groups ordered from smallest to largest', () => {
    const union = disjointUnion([
      generateByDifficulty(9, 'easy', 1),
      generateByDifficulty(4, 'easy', 2),
      generateByDifficulty(6, 'easy', 3),
    ])
    const split = [...divideAndConquer.run(union, 3)].find((e) => e.type === 'split')
    expect(split?.type).toBe('split')
    if (split?.type === 'split') {
      const sizes = split.groups.map((g) => g.length)
      expect([...sizes].sort((a, b) => a - b)).toEqual(sizes)
      expect(sizes.reduce((a, b) => a + b, 0)).toBe(19)
    }
  })

  it('stops at the step limit', () => {
    // This one needs about 2,000 steps (an impossible wedding is refuted in fewer than 100).
    const wedding = generateByDifficulty(60, 'hard', 2)
    const summary = runToEnd(divideAndConquer, wedding, 3, { stepLimit: 100 })
    expect(summary.result).toBe('limit')
    expect(summary.events).toBe(100)
  })

  it('counts splits', () => {
    const union = disjointUnion([generateByDifficulty(6, 'easy', 1), generateByDifficulty(6, 'easy', 2)])
    expect(runToEnd(divideAndConquer, union, 3).splits).toBeGreaterThanOrEqual(1)
    expect(runToEnd(backtracking, union, 3).splits).toBe(0)
  })
})
