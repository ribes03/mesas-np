import { buildAdjacency, UNSEATED, type Wedding } from '../model/types'
import type { Algorithm, SolverEvent } from './events'

/**
 * Chain propagation (breadth-first search) for exactly 2 tables.
 * Seat an unseated guest at table 1; their enemies must go to table 2, the enemies'
 * enemies to table 1, and so on. A seated enemy at the same table proves no plan exists.
 * Never undoes anything: O(n + m).
 */
export function* twoTablesRun(wedding: Wedding, k: number): Generator<SolverEvent> {
  if (k !== 2) throw new Error('Propagation only supports 2 tables')
  const n = wedding.guests.length
  const adjacency = buildAdjacency(wedding)
  const plan = new Array<number>(n).fill(UNSEATED)
  const queue = new Int32Array(n)

  for (let start = 0; start < n; start++) {
    if (plan[start] !== UNSEATED) continue
    plan[start] = 1
    yield { type: 'seat', guest: start, table: 1 }
    let head = 0
    let tail = 0
    queue[tail++] = start
    while (head < tail) {
      const guest = queue[head++]
      for (const enemy of adjacency[guest]) {
        if (plan[enemy] === UNSEATED) {
          plan[enemy] = 3 - plan[guest]
          yield { type: 'seat', guest: enemy, table: plan[enemy] }
          queue[tail++] = enemy
        } else if (plan[enemy] === plan[guest]) {
          yield { type: 'conflict', a: guest, b: enemy }
          yield { type: 'done', result: 'none' }
          return
        }
      }
    }
  }
  yield { type: 'done', result: 'found' }
}

export const twoTables: Algorithm = {
  id: 'propagation',
  name: 'Propagation (2 tables only)',
  description:
    'Seats a guest at table 1, pushes their enemies to table 2, their enemies to table 1, and so on. Never undoes anything: polynomial time.',
  supports: (k) => k === 2,
  complexity: {
    notation: 'O(n + m)',
    kind: 'polynomial',
    explanationKey: 'complexity.propagation',
    evaluate: (n, m) => BigInt(n) + BigInt(m),
  },
  run: (wedding, k) => twoTablesRun(wedding, k),
}
