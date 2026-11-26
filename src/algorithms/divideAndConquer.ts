import { buildAdjacency, UNSEATED, type Wedding } from '../model/types'
import { DEFAULT_STEP_LIMIT, type Algorithm, type RunOptions, type SolverEvent } from './events'

/**
 * Divide and conquer.
 *
 * Whenever the guests still unseated fall into groups with no feuding pairs between them, each
 * group is an independent sub-wedding and is solved on its own: the costs then add up instead
 * of multiplying. Seated guests never connect groups; they only take tables away from their
 * unseated enemies.
 *
 * solve(group):
 *   1. a guest with no free table makes the branch fail;
 *   2. a guest with exactly one free table is seated there (forced move);
 *   3. the remaining unseated guests are split into connected components;
 *   4. several components: `split`, then each is solved on its own, smallest first, between
 *      `enterGroup` and `leaveGroup`; if one fails the branch fails (the others are independent
 *      given the current seating, so trying them differently cannot help); then `join`;
 *   5. one component: pick a bridge guest (an articulation point giving the most balanced split,
 *      otherwise the guest with most unseated enemies, then fewest free tables), try each of its
 *      free tables and recurse.
 *
 * A failing branch unseats, with `unseat` events, everything it seated, so replaying the events
 * always matches the real state. Symmetry is broken only where it is sound: a component with no
 * seated enemies can use any table permutation, so its bridge guest only tries table 1.
 */
export function* divideAndConquerRun(
  wedding: Wedding,
  k: number,
  options: RunOptions = {},
): Generator<SolverEvent> {
  const n = wedding.guests.length
  const limit = options.stepLimit ?? DEFAULT_STEP_LIMIT
  const adjacency = buildAdjacency(wedding)

  const plan = new Int32Array(n) // 0 = unseated
  // blocked[g * (k + 1) + t] = number of seated enemies of g at table t
  const blocked = new Int32Array(n * (k + 1))
  // available[g] = number of tables in 1..k with no seated enemy of g
  const available = new Int32Array(n).fill(k)
  /** Guests in the order they were seated, so a failing branch can undo exactly its own work. */
  const seatedStack: number[] = []

  // Scratch arrays for graph searches; a generation number avoids clearing them between calls.
  const memberMark = new Int32Array(n)
  const visitMark = new Int32Array(n)
  let generation = 0
  const disc = new Int32Array(n)
  const low = new Int32Array(n)
  const subtree = new Int32Array(n)
  const parent = new Int32Array(n)
  const cursor = new Int32Array(n)
  const piecesSum = new Int32Array(n)
  const piecesMax = new Int32Array(n)
  const piecesCount = new Int32Array(n)

  let events = 0
  let stopped = false

  const seat = (guest: number, table: number) => {
    plan[guest] = table
    seatedStack.push(guest)
    for (const enemy of adjacency[guest]) {
      if (blocked[enemy * (k + 1) + table]++ === 0) available[enemy]--
    }
  }
  const unseat = (guest: number) => {
    const table = plan[guest]
    plan[guest] = UNSEATED
    for (const enemy of adjacency[guest]) {
      if (--blocked[enemy * (k + 1) + table] === 0) available[enemy]++
    }
  }
  const freeTables = (guest: number): number[] => {
    const tables: number[] = []
    for (let t = 1; t <= k; t++) if (blocked[guest * (k + 1) + t] === 0) tables.push(t)
    return tables
  }
  const unseatedEnemies = (guest: number, inGroup: (g: number) => boolean): number => {
    let count = 0
    for (const enemy of adjacency[guest]) if (plan[enemy] === UNSEATED && inGroup(enemy)) count++
    return count
  }

  /** Emits one event, unless the step limit is reached (then everything stops). */
  function* emit(event: SolverEvent): Generator<SolverEvent, boolean> {
    if (stopped) return false
    if (events >= limit) {
      stopped = true
      return false
    }
    events++
    yield event
    return true
  }

  function* seatAndEmit(guest: number, table: number): Generator<SolverEvent, boolean> {
    seat(guest, table)
    return yield* emit({ type: 'seat', guest, table })
  }

  /** Unseats, newest first, every guest seated since `mark`. */
  function* undoTo(mark: number): Generator<SolverEvent, boolean> {
    while (seatedStack.length > mark) {
      const guest = seatedStack.pop()!
      unseat(guest)
      if (!(yield* emit({ type: 'unseat', guest }))) return false
    }
    return true
  }

  /** Connected components of the feud graph restricted to these (unseated) guests. */
  const components = (guests: number[]): number[][] => {
    const member = ++generation
    for (const g of guests) memberMark[g] = member
    const groups: number[][] = []
    for (const start of guests) {
      if (visitMark[start] === member) continue
      visitMark[start] = member
      const group = [start]
      for (let head = 0; head < group.length; head++) {
        for (const enemy of adjacency[group[head]]) {
          if (memberMark[enemy] === member && visitMark[enemy] !== member && plan[enemy] === UNSEATED) {
            visitMark[enemy] = member
            group.push(enemy)
          }
        }
      }
      groups.push(group)
    }
    return groups
  }

  /**
   * The guest whose seating best breaks this connected group apart: the articulation point
   * leaving the smallest largest piece; with none, the guest with most unseated enemies, then
   * fewest free tables, then lowest index. Tarjan's algorithm, iterative, O(n + m).
   */
  const chooseBridge = (group: number[]): number => {
    if (group.length === 1) return group[0]
    const member = ++generation
    for (const g of group) {
      memberMark[g] = member
      disc[g] = 0
      piecesSum[g] = 0
      piecesMax[g] = 0
      piecesCount[g] = 0
      cursor[g] = 0
    }
    const inGroup = (g: number) => memberMark[g] === member && plan[g] === UNSEATED
    const root = group[0]
    let time = 0
    const stack = [root]
    disc[root] = low[root] = ++time
    subtree[root] = 1
    parent[root] = -1
    while (stack.length > 0) {
      const v = stack[stack.length - 1]
      const neighbours = adjacency[v]
      if (cursor[v] < neighbours.length) {
        const u = neighbours[cursor[v]++]
        if (!inGroup(u)) continue
        if (disc[u] === 0) {
          parent[u] = v
          disc[u] = low[u] = ++time
          subtree[u] = 1
          stack.push(u)
        } else if (u !== parent[v]) {
          low[v] = Math.min(low[v], disc[u])
        }
        continue
      }
      stack.pop()
      const p = parent[v]
      if (p < 0) continue
      low[p] = Math.min(low[p], low[v])
      subtree[p] += subtree[v]
      if (low[v] >= disc[p]) {
        // Removing p cuts v's whole subtree off as a separate piece.
        piecesSum[p] += subtree[v]
        piecesMax[p] = Math.max(piecesMax[p], subtree[v])
        piecesCount[p]++
      }
    }

    let best = -1
    let bestLargest = Infinity
    let bestDegree = -1
    for (const g of group) {
      const isArticulation = g === root ? piecesCount[g] >= 2 : piecesCount[g] >= 1
      if (!isArticulation) continue
      const rest = g === root ? 0 : group.length - 1 - piecesSum[g]
      const largest = Math.max(piecesMax[g], rest)
      const degree = unseatedEnemies(g, inGroup)
      if (largest < bestLargest || (largest === bestLargest && degree > bestDegree)) {
        best = g
        bestLargest = largest
        bestDegree = degree
      }
    }
    if (best >= 0) return best

    for (const g of group) {
      const degree = unseatedEnemies(g, inGroup)
      if (
        degree > bestDegree ||
        (degree === bestDegree && best >= 0 && available[g] < available[best])
      ) {
        best = g
        bestDegree = degree
      }
    }
    return best
  }

  /** Seats every guest of this group (and only those), or fails leaving them all unseated. */
  function* solve(guests: number[]): Generator<SolverEvent, boolean> {
    const mark = seatedStack.length

    // Steps 1 and 2: dead ends and forced moves.
    let remaining = guests.filter((g) => plan[g] === UNSEATED)
    for (;;) {
      if (remaining.length === 0) return true
      let forced = -1
      for (const g of remaining) {
        if (available[g] === 0) {
          yield* undoTo(mark)
          return false
        }
        if (available[g] === 1 && forced < 0) forced = g
      }
      if (forced < 0) break
      if (!(yield* seatAndEmit(forced, freeTables(forced)[0]))) return false
      remaining = remaining.filter((g) => plan[g] === UNSEATED)
    }

    // Step 3: independent groups.
    const groups = components(remaining)

    // Step 4: several groups, each solved on its own.
    if (groups.length > 1) {
      groups.sort((a, b) => a.length - b.length || a[0] - b[0])
      if (!(yield* emit({ type: 'split', groups }))) return false
      for (let index = 0; index < groups.length; index++) {
        if (!(yield* emit({ type: 'enterGroup', index }))) return false
        const solved = yield* solve(groups[index])
        if (stopped) return false
        if (!(yield* emit({ type: 'leaveGroup', solved }))) return false
        if (!solved) {
          if (!(yield* emit({ type: 'join' }))) return false
          yield* undoTo(mark)
          return false
        }
      }
      return yield* emit({ type: 'join' })
    }

    // Step 5: one group; break it at the bridge guest.
    const group = groups[0]
    const bridge = chooseBridge(group)
    if (!(yield* emit({ type: 'bridge', guest: bridge }))) return false
    // With no seated enemy anywhere in this group, table labels are interchangeable here.
    const symmetric = group.every((g) => available[g] === k)
    const tables = symmetric ? [1] : freeTables(bridge)
    for (const table of tables) {
      const bridgeMark = seatedStack.length
      if (!(yield* seatAndEmit(bridge, table))) return false
      const solved = yield* solve(group)
      if (stopped) return false
      if (solved) return true
      if (!(yield* undoTo(bridgeMark))) return false
    }
    yield* undoTo(mark)
    return false
  }

  const everyone = wedding.guests.map((g) => g.id)
  const solved = yield* solve(everyone)
  if (stopped) {
    yield { type: 'done', result: 'limit' }
    return
  }
  yield { type: 'done', result: solved ? 'found' : 'none' }
}

export const divideAndConquer: Algorithm = {
  id: 'divideAndConquer',
  nameKey: 'algorithm.divideAndConquer.name',
  descriptionKey: 'algorithm.divideAndConquer.description',
  supports: (k) => k >= 1,
  emitsSplits: true,
  experimentOptIn: true,
  complexity: {
    notation: 'O(k^n)',
    kind: 'exponential',
    explanationKey: 'complexity.divideAndConquer',
    evaluate: (n, _m, k) => BigInt(k) ** BigInt(n),
  },
  run: (wedding, k, options) => divideAndConquerRun(wedding, k, options),
}
