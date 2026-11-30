import type { SolverEvent, SolverResult } from '../algorithms/events'
import { UNSEATED, type Feud, type SeatingPlan, type Wedding } from '../model/types'

/** Maximum number of events kept for going backwards. Older events are forgotten. */
export const LOG_CAPACITY = 300_000

const SEAT = 0
const UNSEAT = 1
const CONFLICT = 2
const DONE = 3
const SPLIT = 4
const ENTER_GROUP = 5
const LEAVE_GROUP = 6
const JOIN = 7
const BRIDGE = 8
/** An event type this player does not know: kept in the log as a step, but it changes nothing. */
const UNKNOWN = 9
const FLOW = 10
const CONVERGED = 11

/** State of a continuous method after a `flow` event. */
export interface FlowState {
  energy: number
  conflicts: number
  /** Guest g, table t at g * k + t, as 0..255. */
  distribution: Uint8Array
}

/** One active division into independent groups (innermost last in `splitStack`). */
export interface SplitFrame {
  groups: number[][]
  /** Index of the group being solved, or -1 between groups. */
  current: number
}
const RESULTS: SolverResult[] = ['found', 'none', 'limit', 'stuck']

/**
 * Turns a stream of solver events into hall state and counters.
 *
 * Every event pulled from the algorithm is written to a ring buffer (the event log) together
 * with what it overwrote, so the player can move backwards as well as forwards. Once more than
 * `capacity` events have been pulled, the oldest ones are dropped: counting continues, but
 * positions before `logStart` can no longer be reached.
 *
 * Positions are absolute: `position` is the number of events applied so far.
 */
export class Player {
  readonly wedding: Wedding
  readonly k: number
  readonly capacity: number

  /** Current table of each guest (0 = unseated). Mutated in place; do not modify from outside. */
  readonly plan: SeatingPlan
  position = 0
  /** Events pulled from the algorithm so far. */
  total = 0
  seated = 0
  seatings = 0
  undos = 0
  conflicts = 0
  lastConflict: Feud | null = null
  /** Active divisions into independent groups, outermost first. */
  readonly splitStack: SplitFrame[] = []
  /** `split` events applied so far. */
  splits = 0
  /** Size of the largest group solved successfully so far (0 if none). */
  largestGroupSolved = 0
  /** Independent groups currently being solved, nested (enterGroup minus leaveGroup). */
  depth = 0
  /** Guest named by the latest `bridge` event, or -1. */
  bridge = -1
  /** Groups of the most recent split applied (kept after it is joined), or null. */
  lastSplit: number[][] | null = null
  /** Latest `flow` state applied (gradient flow), or null. */
  flow: FlowState | null = null
  /** `flow` events applied: integration steps. */
  iterations = 0
  /** Conflicts reported by a `converged` event (the flow stopped), or null while still moving. */
  convergedConflicts: number | null = null
  result: SolverResult | null = null
  /** True once the algorithm has emitted `done` (or stopped emitting). */
  exhausted = false

  private source: Iterator<SolverEvent>
  // Ring buffer, one slot per event: kind, two operands, and the table the event overwrote.
  private kind: Uint8Array
  private x: Int32Array
  private y: Int32Array
  private previous: Int32Array
  /** Per-slot payloads that do not fit in the integer arrays (split groups, joined frames). */
  private extra: unknown[]

  constructor(wedding: Wedding, k: number, events: Iterable<SolverEvent>, capacity = LOG_CAPACITY) {
    this.wedding = wedding
    this.k = k
    this.capacity = capacity
    this.plan = new Array<number>(wedding.guests.length).fill(UNSEATED)
    this.source = events[Symbol.iterator]()
    this.kind = new Uint8Array(capacity)
    this.x = new Int32Array(capacity)
    this.y = new Int32Array(capacity)
    this.previous = new Int32Array(capacity)
    this.extra = new Array<unknown>(capacity)
  }

  /** Oldest position that can still be reached by going backwards. */
  get logStart(): number {
    return Math.max(0, this.total - this.capacity)
  }

  /** True when older events have been dropped from the log. */
  get logTruncated(): boolean {
    return this.logStart > 0
  }

  get canStepBack(): boolean {
    return this.position > this.logStart
  }

  get atEnd(): boolean {
    return this.exhausted && this.position === this.total
  }

  /** Applies the next event, pulling a new one from the algorithm if needed. */
  stepForward(): boolean {
    if (this.position === this.total) {
      if (this.exhausted || !this.pull()) return false
    }
    this.apply(this.position % this.capacity)
    this.position++
    return true
  }

  /** Reverts the last applied event, if it is still in the log. */
  stepBack(): boolean {
    if (!this.canStepBack) return false
    this.position--
    this.revert(this.position % this.capacity)
    return true
  }

  /** Applies up to `count` events; returns how many were applied. */
  advance(count: number): number {
    let applied = 0
    while (applied < count && this.stepForward()) applied++
    return applied
  }

  /** Moves to `target` (clamped to what is reachable); returns the new position. */
  seek(target: number): number {
    while (this.position > target && this.stepBack());
    while (this.position < target && this.stepForward());
    return this.position
  }

  /** Last event applied, or null at position 0 or when it is no longer in the log. */
  lastEvent(): SolverEvent | null {
    if (this.position === 0 || this.position - 1 < this.logStart) return null
    return this.decode((this.position - 1) % this.capacity)
  }

  /** The innermost active split, or null. */
  get activeSplit(): SplitFrame | null {
    return this.splitStack.length ? this.splitStack[this.splitStack.length - 1] : null
  }

  private pull(): boolean {
    const next = this.source.next()
    if (next.done) {
      this.exhausted = true
      return false
    }
    const slot = this.total % this.capacity
    const event = next.value
    this.extra[slot] = undefined
    switch (event.type) {
      case 'seat':
        this.kind[slot] = SEAT
        this.x[slot] = event.guest
        this.y[slot] = event.table
        break
      case 'unseat':
        this.kind[slot] = UNSEAT
        this.x[slot] = event.guest
        break
      case 'conflict':
        this.kind[slot] = CONFLICT
        this.x[slot] = event.a
        this.y[slot] = event.b
        break
      case 'done':
        this.kind[slot] = DONE
        this.x[slot] = RESULTS.indexOf(event.result)
        this.exhausted = true
        break
      case 'split':
        this.kind[slot] = SPLIT
        this.extra[slot] = { groups: event.groups, previousLast: null }
        break
      case 'enterGroup':
        this.kind[slot] = ENTER_GROUP
        this.x[slot] = event.index
        break
      case 'leaveGroup':
        this.kind[slot] = LEAVE_GROUP
        this.x[slot] = event.solved ? 1 : 0
        break
      case 'join':
        this.kind[slot] = JOIN
        break
      case 'bridge':
        this.kind[slot] = BRIDGE
        this.x[slot] = event.guest
        break
      case 'flow':
        this.kind[slot] = FLOW
        this.extra[slot] = { energy: event.energy, conflicts: event.conflicts, distribution: event.distribution }
        break
      case 'converged':
        this.kind[slot] = CONVERGED
        this.x[slot] = event.conflicts
        break
      default:
        // Unknown event types are skipped, never fatal: newer algorithms may emit more kinds.
        this.kind[slot] = UNKNOWN
    }
    this.total++
    return true
  }

  private decode(slot: number): SolverEvent | null {
    switch (this.kind[slot]) {
      case SEAT:
        return { type: 'seat', guest: this.x[slot], table: this.y[slot] }
      case UNSEAT:
        return { type: 'unseat', guest: this.x[slot] }
      case CONFLICT:
        return { type: 'conflict', a: this.x[slot], b: this.y[slot] }
      case DONE:
        return { type: 'done', result: RESULTS[this.x[slot]] }
      case SPLIT:
        return { type: 'split', groups: (this.extra[slot] as SplitPayload).groups }
      case ENTER_GROUP:
        return { type: 'enterGroup', index: this.x[slot] }
      case LEAVE_GROUP:
        return { type: 'leaveGroup', solved: this.x[slot] === 1 }
      case JOIN:
        return { type: 'join' }
      case BRIDGE:
        return { type: 'bridge', guest: this.x[slot] }
      case FLOW: {
        const state = this.extra[slot] as FlowState
        return { type: 'flow', ...state }
      }
      case CONVERGED:
        return { type: 'converged', conflicts: this.x[slot] }
      default:
        return null
    }
  }

  private setTable(guest: number, table: number) {
    const before = this.plan[guest]
    if (before === UNSEATED && table !== UNSEATED) this.seated++
    if (before !== UNSEATED && table === UNSEATED) this.seated--
    this.plan[guest] = table
  }

  private apply(slot: number) {
    switch (this.kind[slot]) {
      case SEAT:
        this.previous[slot] = this.plan[this.x[slot]]
        this.setTable(this.x[slot], this.y[slot])
        this.seatings++
        break
      case UNSEAT:
        this.previous[slot] = this.plan[this.x[slot]]
        this.setTable(this.x[slot], UNSEATED)
        this.undos++
        break
      case CONFLICT:
        this.conflicts++
        this.lastConflict = { a: this.x[slot], b: this.y[slot] }
        break
      case DONE:
        this.result = RESULTS[this.x[slot]]
        break
      case SPLIT: {
        const payload = this.extra[slot] as SplitPayload
        payload.previousLast = this.lastSplit
        this.splitStack.push({ groups: payload.groups, current: -1 })
        this.splits++
        this.lastSplit = payload.groups
        break
      }
      case ENTER_GROUP: {
        const frame = this.activeSplit
        if (!frame) break
        this.previous[slot] = frame.current
        frame.current = this.x[slot]
        this.depth++
        break
      }
      case LEAVE_GROUP: {
        const frame = this.activeSplit
        if (!frame) break
        this.y[slot] = frame.current
        this.previous[slot] = this.largestGroupSolved
        if (this.x[slot] === 1 && frame.current >= 0) {
          this.largestGroupSolved = Math.max(this.largestGroupSolved, frame.groups[frame.current].length)
        }
        frame.current = -1
        this.depth--
        break
      }
      case JOIN:
        this.extra[slot] = this.splitStack.pop()
        break
      case BRIDGE:
        this.previous[slot] = this.bridge
        this.bridge = this.x[slot]
        break
      case FLOW:
        this.flow = this.extra[slot] as FlowState
        this.iterations++
        break
      case CONVERGED:
        this.convergedConflicts = this.x[slot]
        break
    }
  }

  private revert(slot: number) {
    switch (this.kind[slot]) {
      case SEAT:
        this.setTable(this.x[slot], this.previous[slot])
        this.seatings--
        break
      case UNSEAT:
        this.setTable(this.x[slot], this.previous[slot])
        this.undos--
        break
      case CONFLICT:
        this.conflicts--
        this.lastConflict = null
        break
      case DONE:
        this.result = null
        break
      case SPLIT: {
        this.splitStack.pop()
        this.splits--
        this.lastSplit = (this.extra[slot] as SplitPayload).previousLast
        break
      }
      case ENTER_GROUP: {
        const frame = this.activeSplit
        if (!frame) break
        frame.current = this.previous[slot]
        this.depth--
        break
      }
      case LEAVE_GROUP: {
        const frame = this.activeSplit
        if (!frame) break
        frame.current = this.y[slot]
        this.largestGroupSolved = this.previous[slot]
        this.depth++
        break
      }
      case JOIN: {
        const frame = this.extra[slot] as SplitFrame | undefined
        if (frame) this.splitStack.push(frame)
        break
      }
      case BRIDGE:
        this.bridge = this.previous[slot]
        break
      case FLOW:
        this.iterations--
        this.flow = this.previousFlow(slot)
        break
      case CONVERGED:
        this.convergedConflicts = null
        break
    }
  }

  /**
   * The flow state before the `flow` event in `slot`: the nearest earlier `flow` event still in
   * the log (a few slots back: only seat events come between two flow steps), or null.
   * Payloads never point at each other, so dropped log slots are really freed.
   */
  private previousFlow(slot: number): FlowState | null {
    for (let position = this.position - 1; position >= this.logStart; position--) {
      const s = position % this.capacity
      if (s === slot) continue
      if (this.kind[s] === FLOW) return this.extra[s] as FlowState
    }
    return null
  }
}

interface SplitPayload {
  groups: number[][]
  /** lastSplit before this split was applied, restored when stepping back over it. */
  previousLast: number[][] | null
}
