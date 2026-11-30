import { describe, expect, it } from 'vitest'
import { generateByDifficulty, generateWedding, STRUCTURES } from '../model/generator'
import { makeWedding } from '../model/types'
import { Player } from '../player/player'
import { backtracking } from './backtracking'
import type { SolverEvent } from './events'
import { flowEnergy, gradientFlow, weddingSeed } from './gradientFlow'
import { runToEnd } from './runner'
import { isValidSeatingPlan, verify } from './verify'

const collect = (events: Iterable<SolverEvent>) => [...events]

describe('gradient flow', () => {
  it('only ever answers found, stuck or limit, and every found plan passes verify', () => {
    const counts = { found: 0, stuck: 0, limit: 0 }
    for (let i = 0; i < 150; i++) {
      const structure = STRUCTURES[i % 3]
      const k = 2 + (i % 3)
      const wedding = generateWedding({ n: 6 + (i % 20), averageDegree: [1.5, 2.5, 4.7, 6][i % 4], seed: 500 + i, structure })
      const summary = runToEnd(gradientFlow, wedding, k)
      expect(summary.result).not.toBe('none')
      if (summary.result === 'found') expect(isValidSeatingPlan(wedding, summary.plan, k)).toBe(true)
      counts[summary.result as 'found' | 'stuck' | 'limit']++
    }
    expect(counts.found).toBeGreaterThan(30)
    expect(counts.stuck).toBeGreaterThan(10)
  })

  it('reports converged with the conflicts that remain right before stuck', () => {
    for (let seed = 1; seed <= 15; seed++) {
      const wedding = generateByDifficulty(20, 'hard', seed)
      const events = collect(gradientFlow.run(wedding, 3))
      const done = events[events.length - 1]
      if (done.type !== 'done' || done.result !== 'stuck') continue
      const converged = events[events.length - 2]
      expect(converged.type).toBe('converged')
      const plan = runToEnd(gradientFlow, wedding, 3).plan
      expect(converged.type === 'converged' && converged.conflicts).toBe(verify(wedding, plan).length)
      expect(verify(wedding, plan).length).toBeGreaterThan(0)
    }
  })

  it('finds a plan on most easy weddings', () => {
    let found = 0
    let total = 0
    for (const n of [10, 16, 20, 30]) {
      for (let seed = 1; seed <= 10; seed++) {
        total++
        if (runToEnd(gradientFlow, generateByDifficulty(n, 'easy', seed), 3).result === 'found') found++
      }
    }
    expect(found / total).toBeGreaterThan(0.85)
  })

  it('gets stuck on a hard wedding that backtracking proves has a plan (n = 18, seed 12)', () => {
    const wedding = generateByDifficulty(18, 'hard', 12)
    expect(runToEnd(gradientFlow, wedding, 3).result).toBe('stuck')
    const exact = runToEnd(backtracking, wedding, 3)
    expect(exact.result).toBe('found')
    expect(isValidSeatingPlan(wedding, exact.plan, 3)).toBe(true)
  })

  it('is reproducible: same wedding and dt, same trajectory; another dt, another one', () => {
    const wedding = generateByDifficulty(24, 'hard', 3)
    const a = collect(gradientFlow.run(wedding, 3))
    const b = collect(gradientFlow.run(wedding, 3))
    expect(b).toEqual(a)
    expect(weddingSeed(wedding)).toBe(weddingSeed(generateByDifficulty(24, 'hard', 3)))
    expect(collect(gradientFlow.run(wedding, 3, { stepSize: 2 }))).not.toEqual(a)
  })

  it('energy decreases overall and is zero for a proper plan', () => {
    const wedding = generateByDifficulty(20, 'easy', 2)
    const energies = collect(gradientFlow.run(wedding, 3))
      .filter((e) => e.type === 'flow')
      .map((e) => (e.type === 'flow' ? e.energy : 0))
    expect(energies[energies.length - 1]).toBeLessThan(energies[0])
    const k = 3
    const p = new Float64Array(3 * k)
    p[0] = 1
    p[k + 1] = 1
    p[2 * k + 2] = 1
    expect(flowEnergy(makeWedding(['A', 'B', 'C'], [[0, 1], [1, 2], [0, 2]]), p, k)).toBe(0)
  })

  it('respects the step limit', () => {
    const summary = runToEnd(gradientFlow, generateByDifficulty(40, 'hard', 1), 3, { stepLimit: 30 })
    expect(summary.result).toBe('limit')
    expect(summary.events).toBe(30)
  })

  it('declares no bound: unknown, exponential, one-sided', () => {
    expect(gradientFlow.complexity.notation).toBe('unknown')
    expect(gradientFlow.complexity.kind).toBe('exponential')
    expect(gradientFlow.oneSided).toBe(true)
    expect(gradientFlow.supports(2) && gradientFlow.supports(4)).toBe(true)
  })
})

describe('player with gradient flow', () => {
  it('applies and reverts flow and converged events, and shows stuck (not none)', () => {
    const wedding = generateByDifficulty(18, 'hard', 12)
    const player = new Player(wedding, 3, gradientFlow.run(wedding, 3))
    player.advance(1_000_000)
    expect(player.result).toBe('stuck')
    expect(player.convergedConflicts).toBeGreaterThan(0)
    const finalIterations = player.iterations
    const finalEnergy = player.flow!.energy
    expect(finalIterations).toBe(runToEnd(gradientFlow, wedding, 3).iterations)

    player.seek(0)
    expect(player.flow).toBeNull()
    expect(player.iterations).toBe(0)
    expect(player.result).toBeNull()
    expect(player.convergedConflicts).toBeNull()
    expect(player.seated).toBe(0)

    // Halfway, the flow state is the one of the latest flow event before that position.
    const events = collect(gradientFlow.run(wedding, 3))
    const half = Math.floor(events.length / 2)
    player.seek(half)
    const lastFlow = events.slice(0, half).filter((e) => e.type === 'flow').pop()
    expect(player.flow?.energy).toBe(lastFlow?.type === 'flow' ? lastFlow.energy : undefined)
    player.seek(player.total)
    expect(player.flow!.energy).toBe(finalEnergy)
    expect(player.iterations).toBe(finalIterations)
    expect(player.result).toBe('stuck')
  })
})
