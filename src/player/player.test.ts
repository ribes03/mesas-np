import { describe, expect, it } from 'vitest'
import { backtracking } from '../algorithms/backtracking'
import { runToEnd } from '../algorithms/runner'
import { twoTables } from '../algorithms/twoTables'
import { generateByDifficulty } from '../model/generator'
import { makeWedding } from '../model/types'
import { Player } from './player'

const wedding = generateByDifficulty(16, 'hard', 5)

function snapshot(player: Player) {
  return {
    plan: [...player.plan],
    position: player.position,
    seated: player.seated,
    seatings: player.seatings,
    undos: player.undos,
    conflicts: player.conflicts,
    result: player.result,
  }
}

describe('Player', () => {
  it('ends in the same state as running the algorithm directly', () => {
    const summary = runToEnd(backtracking, wedding, 3)
    const player = new Player(wedding, 3, backtracking.run(wedding, 3))
    player.advance(Infinity)
    expect(player.atEnd).toBe(true)
    expect(player.result).toBe(summary.result)
    expect(player.plan).toEqual(summary.plan)
    expect(player.seatings).toBe(summary.seatings)
    expect(player.undos).toBe(summary.undos)
    expect(player.total).toBe(summary.events + 1) // plus the done event
  })

  it('steps back to the very beginning', () => {
    const player = new Player(wedding, 3, backtracking.run(wedding, 3))
    player.advance(Infinity)
    while (player.stepBack());
    expect(snapshot(player)).toEqual({
      plan: new Array(16).fill(0),
      position: 0,
      seated: 0,
      seatings: 0,
      undos: 0,
      conflicts: 0,
      result: null,
    })
  })

  it('shows the same state at a position whether reached forwards or backwards', () => {
    const forward = new Player(wedding, 3, backtracking.run(wedding, 3))
    const backward = new Player(wedding, 3, backtracking.run(wedding, 3))
    backward.advance(Infinity)
    for (const target of [0, 1, 7, 50, 333, Math.floor(backward.total / 2), backward.total]) {
      forward.seek(target)
      backward.seek(target)
      expect(snapshot(backward)).toEqual(snapshot(forward))
    }
  })

  it('keeps the seated count consistent with the plan', () => {
    const player = new Player(wedding, 3, backtracking.run(wedding, 3))
    for (let i = 0; i < 500 && player.stepForward(); i++) {
      expect(player.seated).toBe(player.plan.filter((t) => t !== 0).length)
    }
  })

  it('records conflicts and clears them when stepping back', () => {
    const triangle = makeWedding(['A', 'B', 'C'], [[0, 1], [1, 2], [0, 2]])
    const player = new Player(triangle, 2, twoTables.run(triangle, 2))
    player.advance(Infinity)
    expect(player.result).toBe('none')
    expect(player.conflicts).toBe(1)
    expect(player.lastConflict).not.toBeNull()
    player.stepBack() // done
    expect(player.result).toBeNull()
    player.stepBack() // conflict
    expect(player.lastConflict).toBeNull()
  })

  it('exposes the last applied event', () => {
    const player = new Player(wedding, 3, backtracking.run(wedding, 3))
    expect(player.lastEvent()).toBeNull()
    player.stepForward()
    expect(player.lastEvent()).toEqual({ type: 'seat', guest: 0, table: 1 })
  })

  describe('limited log', () => {
    const big = generateByDifficulty(30, 'hard', 1)

    it('keeps counting but cannot go back further than the capacity', () => {
      const player = new Player(big, 3, backtracking.run(big, 3), 100)
      player.advance(1000)
      expect(player.position).toBe(1000)
      expect(player.logTruncated).toBe(true)
      expect(player.logStart).toBe(900)
      expect(player.seek(0)).toBe(900)
      expect(player.canStepBack).toBe(false)
      expect(player.stepBack()).toBe(false)
    })

    it('still reproduces the right state inside the window', () => {
      const limited = new Player(big, 3, backtracking.run(big, 3), 100)
      const unlimited = new Player(big, 3, backtracking.run(big, 3))
      limited.advance(1000)
      limited.seek(950)
      unlimited.seek(950)
      expect(snapshot(limited)).toEqual(snapshot(unlimited))
      limited.seek(1200)
      unlimited.seek(1200)
      expect(snapshot(limited)).toEqual(snapshot(unlimited))
    })

    it('does not report truncation while within capacity', () => {
      const player = new Player(big, 3, backtracking.run(big, 3), 100)
      player.advance(100)
      expect(player.logTruncated).toBe(false)
      expect(player.seek(0)).toBe(0)
    })
  })
})
