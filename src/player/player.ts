import type { SolverEvent, SolverResult } from '../algorithms/events'
import { UNSEATED, type Feud, type SeatingPlan, type Wedding } from '../model/types'

/** Maximum number of events kept for going backwards. Older events are forgotten. */
export const LOG_CAPACITY = 300_000

const SEAT = 0
const UNSEAT = 1
const CONFLICT = 2
const DONE = 3
const RESULTS: SolverResult[] = ['found', 'none', 'limit']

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
  result: SolverResult | null = null
  /** True once the algorithm has emitted `done` (or stopped emitting). */
  exhausted = false

  private source: Iterator<SolverEvent>
  // Ring buffer, one slot per event: kind, two operands, and the table the event overwrote.
  private kind: Uint8Array
  private x: Int32Array
  private y: Int32Array
  private previous: Int32Array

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

  private pull(): boolean {
    const next = this.source.next()
    if (next.done) {
      this.exhausted = true
      return false
    }
    const slot = this.total % this.capacity
    const event = next.value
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
    }
    this.total++
    return true
  }

  private decode(slot: number): SolverEvent {
    switch (this.kind[slot]) {
      case SEAT:
        return { type: 'seat', guest: this.x[slot], table: this.y[slot] }
      case UNSEAT:
        return { type: 'unseat', guest: this.x[slot] }
      case CONFLICT:
        return { type: 'conflict', a: this.x[slot], b: this.y[slot] }
      default:
        return { type: 'done', result: RESULTS[this.x[slot]] }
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
    }
  }
}
