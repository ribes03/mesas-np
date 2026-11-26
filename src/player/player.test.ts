import { describe, expect, it } from 'vitest'
import { backtracking } from '../algorithms/backtracking'
import { divideAndConquer } from '../algorithms/divideAndConquer'
import type { SolverEvent } from '../algorithms/events'
import { runToEnd } from '../algorithms/runner'
import { twoTables } from '../algorithms/twoTables'
import { generateByDifficulty } from '../model/generator'
import { guestNames } from '../model/generator'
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

describe('Player with divide and conquer events', () => {
  // Three separate easy weddings side by side: the hall splits at once.
  const parts = [generateByDifficulty(7, 'hard', 11), generateByDifficulty(5, 'hard', 12), generateByDifficulty(8, 'hard', 13)]
  const pairs: [number, number][] = []
  let offset = 0
  for (const part of parts) {
    for (const f of part.feuds) pairs.push([f.a + offset, f.b + offset])
    offset += part.guests.length
  }
  const union = makeWedding(guestNames(offset), pairs)

  const splitState = (player: Player) => ({
    stack: player.splitStack.map((f) => ({ groups: f.groups.map((g) => [...g]), current: f.current })),
    splits: player.splits,
    depth: player.depth,
    largest: player.largestGroupSolved,
    bridge: player.bridge,
    last: player.lastSplit,
    plan: [...player.plan],
  })

  it('restores the groups and counters when stepping back over split events', () => {
    const player = new Player(union, 3, divideAndConquer.run(union, 3))
    const snapshots: ReturnType<typeof splitState>[] = [splitState(player)]
    while (player.stepForward()) snapshots.push(splitState(player))
    expect(player.splits).toBeGreaterThan(0)
    expect(snapshots.some((s) => s.stack.length > 0)).toBe(true)
    // Walk all the way back, checking every position against the state seen going forward.
    for (let position = player.total; position >= 0; position--) {
      player.seek(position)
      expect(splitState(player)).toEqual(snapshots[position])
    }
    // And forward again over the same events.
    for (let position = 0; position <= player.total; position += 7) {
      player.seek(position)
      expect(splitState(player)).toEqual(snapshots[position])
    }
  })

  it('ends with no active split and depth 0', () => {
    const player = new Player(union, 3, divideAndConquer.run(union, 3))
    player.advance(Infinity)
    expect(player.splitStack).toEqual([])
    expect(player.depth).toBe(0)
    expect(player.lastSplit?.map((g) => g.length).sort()).toEqual([5, 7, 8])
  })

  it('ignores event types it does not know, in both directions', () => {
    const events = [
      { type: 'seat', guest: 0, table: 1 },
      { type: 'mystery', payload: 42 },
      { type: 'seat', guest: 1, table: 2 },
      { type: 'done', result: 'found' },
    ] as unknown as SolverEvent[]
    const tiny = makeWedding(['A', 'B'], [[0, 1]])
    const player = new Player(tiny, 2, events)
    player.advance(Infinity)
    expect(player.position).toBe(4)
    expect([...player.plan]).toEqual([1, 2])
    expect(player.result).toBe('found')
    player.seek(1)
    expect([...player.plan]).toEqual([1, 0])
    expect(player.stepBack()).toBe(true) // back over the seat
    player.seek(2)
    expect(player.lastEvent()).toBeNull() // the unknown event has no decoded form
  })
})
