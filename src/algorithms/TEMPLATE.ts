/**
 * TEMPLATE: a minimal algorithm, to copy when adding your own.
 *
 * How to add a method:
 *   1. Copy this file to `src/algorithms/myMethod.ts` and give it a new, stable `id`.
 *   2. Add one line to the `ALGORITHMS` list in `src/algorithms/registry.ts`:
 *        import { greedy } from './myMethod'
 *        export const ALGORITHMS: Algorithm[] = [twoTables, backtracking, greedy]
 *   3. Fill in `complexity` (mandatory), and add the texts for `nameKey`, `descriptionKey` and
 *      `complexity.explanationKey` to src/i18n/en.ts and src/i18n/es.ts.
 *   4. Run `npm test`: the registry tests check that every plan your method reports as
 *      found really passes `verify`.
 *
 * That's all: the method selector, the animation, the counters and the Experiment pick it up
 * automatically. Nothing in `src/ui/` needs to change.
 *
 * Rules for an algorithm:
 *   - It is a generator (`function*`) with no React or DOM dependencies.
 *   - It yields one event per step: `seat`, `unseat` (undo), `conflict`, and finally `done`.
 *   - Tables are numbered 1..k; the player rebuilds the seating plan from your events.
 *   - Never claim `found` unless the plan is valid: the app checks it with `verify` and
 *     shows a visible error if it is not.
 *   - `done` with `limit` means "gave up without an answer" (step limit, or a heuristic
 *     that is not complete, like this one).
 */
import { buildAdjacency, UNSEATED, type Wedding } from '../model/types'
import { DEFAULT_STEP_LIMIT, type Algorithm, type RunOptions, type SolverEvent } from './events'

/** Greedy first fit: each guest takes the lowest table free of enemies. Fast, never undoes, may give up. */
function* greedyRun(wedding: Wedding, k: number, options: RunOptions = {}): Generator<SolverEvent> {
  const limit = options.stepLimit ?? DEFAULT_STEP_LIMIT
  const adjacency = buildAdjacency(wedding)
  const plan = new Array<number>(wedding.guests.length).fill(UNSEATED)
  let events = 0

  for (const { id: guest } of wedding.guests) {
    if (events >= limit) {
      yield { type: 'done', result: 'limit' }
      return
    }
    const taken = new Set(adjacency[guest].map((enemy) => plan[enemy]))
    let table = 1
    while (table <= k && taken.has(table)) table++
    if (table > k) {
      // Greedy is not complete: getting stuck does not prove that no plan exists.
      yield { type: 'done', result: 'limit' }
      return
    }
    plan[guest] = table
    events++
    yield { type: 'seat', guest, table }
  }
  yield { type: 'done', result: 'found' }
}

export const greedy: Algorithm = {
  id: 'greedy',
  // Texts are translation keys, not text: add them to src/i18n/en.ts AND src/i18n/es.ts
  // (TypeScript reports a key missing from es.ts).
  nameKey: 'algorithm.greedy.name',
  descriptionKey: 'algorithm.greedy.description',
  supports: (k) => k >= 1,
  // Mandatory: the cost in Big-O (n = guests, m = feuds, k = tables). `explanationKey` is a
  // translation key holding one plain sentence saying why. The notation is never translated. A method with no proven
  // bound uses notation 'unknown' and kind 'exponential', and says so in its explanation.
  complexity: {
    notation: 'O(n + m)',
    kind: 'polynomial',
    explanationKey: 'complexity.greedy',
    evaluate: (n, m) => BigInt(n) + BigInt(m),
  },
  run: (wedding, k, options) => greedyRun(wedding, k, options),
}
