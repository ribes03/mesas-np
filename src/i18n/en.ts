/** English texts. This dictionary defines the set of keys every language must provide. */
export const en = {
  'complexity.verify': 'Checking looks at each feud once, so the work grows in step with the number of feuds.',
  'complexity.propagation':
    'Each guest is seated once and each feud is looked at a fixed number of times; nothing is ever undone.',
  'complexity.backtracking':
    'In the worst case it tries every table for every guest, k × k × … × k = k^n combinations, before it can answer.',
  'complexity.bruteForce': 'Each of the n guests can sit at any of the k tables, so there are k^n possible plans.',
  'complexity.greedy': 'Each guest looks at their enemies once and takes the lowest free table, never undoing.',
  'bigO.legend': 'n = guests · m = feuds · k = tables',
  'bigO.polynomial': 'polynomial',
  'bigO.exponential': 'exponential',
  'bigO.noProvenBound': 'no proven bound',
  'bigO.whatTitle': 'What does O(…) mean?',
  'bigO.whatBody1':
    'Big-O notation describes how the number of steps grows as the wedding gets larger, ignoring constant factors.',
  'bigO.whatBody2':
    'O(n + m) means the work grows in proportion to guests plus feuds: twice the wedding, about twice the work. That is polynomial.',
  'bigO.whatBody3':
    'O(k^n) means each extra guest multiplies the work by k: with 3 tables, one more guest can triple it. That is exponential.',
  'bigO.whatBody4':
    'The split between polynomial and exponential is the whole point of this demo: it is the difference between P and (as far as anyone knows) NP-complete problems.',
  'counters.bound': 'bound',
  'counters.worstCase': 'worst case',
  'counters.boundBar': 'Steps used compared with the bound',
  'counters.everyPlan': 'Trying every plan: {notation}, {kind}',
  'manual.checked': 'Checked {count} feuds · {notation}',
  'growth.change': 'n {from} → {to}:',
  'growth.grows': '{notation} grows by {delta} steps',
  'growth.shrinks': '{notation} shrinks by {delta} steps',
  'growth.times2': '{notation} doubles',
  'growth.times3': '{notation} triples',
  'growth.times4': '{notation} quadruples',
  'growth.timesN': '{notation} multiplies by {factor}',
  'growth.divided2': '{notation} halves',
  'growth.divided3': '{notation} drops to a third',
  'growth.divided4': '{notation} drops to a quarter',
  'growth.dividedN': '{notation} divides by {factor}',
  'growth.changes': '{notation} goes from {before} to {after}',
  'experiment.fitLinear': 'measured ≈ {a}·n',
  'experiment.fitExponential': 'measured ≈ {c} · {b}^n',
  'experiment.fitNote':
    'Fits are measured on random hard weddings. Big-O is a worst-case upper bound, so measured counts are normally well below it. Dashed lines show the fits.',
}

export type MessageKey = keyof typeof en
export type Messages = Record<MessageKey, string>
