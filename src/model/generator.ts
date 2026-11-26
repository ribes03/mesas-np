import { mulberry32 } from './random'
import { makeWedding, type Wedding } from './types'

export type Difficulty = 'easy' | 'hard' | 'impossible'

export const DIFFICULTIES: Difficulty[] = ['easy', 'hard', 'impossible']

/**
 * Average number of feuds per guest for each difficulty (tuned for 3 tables).
 * Around 4.7 random graphs switch from "almost always 3-colourable" to "almost never",
 * which is where backtracking struggles most.
 */
export const DIFFICULTY_DEGREE: Record<Difficulty, number> = {
  easy: 2,
  hard: 4.7,
  impossible: 7,
}

export const GUEST_NAMES = [
  'Ana', 'Ben', 'Bo', 'Carla', 'Dan', 'Eva', 'Finn', 'Gina', 'Hugo', 'Ian',
  'Ines', 'Jack', 'Kai', 'Lena', 'Leo', 'Max', 'Mia', 'Nora', 'Omar', 'Pia',
  'Quinn', 'Rosa', 'Sam', 'Tara', 'Tom', 'Uma', 'Vic', 'Wes', 'Yara', 'Zoe',
]

/** Name of guest `index` (0-based): the fixed list first, then "Guest 31", "Guest 32", ... */
export function guestName(index: number): string {
  return index < GUEST_NAMES.length ? GUEST_NAMES[index] : `Guest ${index + 1}`
}

export function guestNames(n: number): string[] {
  return Array.from({ length: n }, (_, i) => guestName(i))
}

/** How feuds are laid out. `random` is the original generator (and the default). */
export type Structure = 'random' | 'clustered' | 'tree'

export const STRUCTURES: Structure[] = ['random', 'clustered', 'tree']

export interface GeneratorParams {
  n: number
  averageDegree: number
  seed: number
  /** Default `random`: exactly the weddings generated before structures existed. */
  structure?: Structure
  /** clustered only: number of groups (default max(2, round(n / 8))). */
  groups?: number
  /** clustered only: feuding pairs between different groups (default: the number of groups). */
  bridges?: number
}

/** Draws `count` items uniformly from `items` (a partial Fisher-Yates shuffle, in place). */
function sample<T>(items: T[], count: number, random: () => number): T[] {
  const m = Math.min(items.length, Math.max(0, count))
  for (let i = 0; i < m; i++) {
    const j = i + Math.floor(random() * (items.length - i))
    const tmp = items[i]
    items[i] = items[j]
    items[j] = tmp
  }
  return items.slice(0, m)
}

const byPair = (x: [number, number], y: [number, number]) => x[0] - y[0] || x[1] - y[1]

/**
 * Wedding generator. Same parameters and seed => same wedding.
 *
 * - random: exactly round(n · d / 2) distinct feuds chosen uniformly among all pairs.
 * - clustered: guests split into `groups` blocks of consecutive indices; `bridges` feuds join
 *   different groups and the rest of the round(n · d / 2) feuds fall inside groups.
 * - tree: a random tree (each guest after the first feuds with one earlier guest) plus
 *   round(max(0, d − 2) · n / 10) extra feuds, so it stays tree-like.
 */
export function generateWedding(params: GeneratorParams): Wedding {
  const { n, averageDegree, seed, structure = 'random' } = params
  if (structure === 'clustered') return generateClustered(params)
  if (structure === 'tree') return generateTree(n, averageDegree, seed)
  const random = mulberry32(seed)
  const pairs: [number, number][] = []
  for (let a = 0; a < n; a++) {
    for (let b = a + 1; b < n; b++) pairs.push([a, b])
  }
  const m = Math.min(pairs.length, Math.max(0, Math.round((n * averageDegree) / 2)))
  // Partial Fisher-Yates shuffle: the first m pairs become a uniform random sample.
  for (let i = 0; i < m; i++) {
    const j = i + Math.floor(random() * (pairs.length - i))
    const tmp = pairs[i]
    pairs[i] = pairs[j]
    pairs[j] = tmp
  }
  const chosen = pairs.slice(0, m).sort((x, y) => x[0] - y[0] || x[1] - y[1])
  return makeWedding(guestNames(n), chosen)
}

/** Default number of groups in a clustered wedding of n guests. */
export function defaultGroupCount(n: number): number {
  return Math.max(2, Math.round(n / 8))
}

function generateClustered({ n, averageDegree, seed, groups, bridges }: GeneratorParams): Wedding {
  const random = mulberry32(seed)
  const groupCount = Math.max(1, Math.min(n, groups ?? defaultGroupCount(n)))
  // Consecutive blocks, sizes as equal as possible.
  const groupOf = Array.from({ length: n }, (_, i) => Math.min(groupCount - 1, Math.floor((i * groupCount) / n)))
  const inside: [number, number][] = []
  const between: [number, number][] = []
  for (let a = 0; a < n; a++) {
    for (let b = a + 1; b < n; b++) (groupOf[a] === groupOf[b] ? inside : between).push([a, b])
  }
  const m = Math.min(inside.length + between.length, Math.max(0, Math.round((n * averageDegree) / 2)))
  const bridgeCount = Math.min(between.length, m, Math.max(0, bridges ?? groupCount))
  const chosenInside = sample(inside, m - bridgeCount, random)
  // If the groups are too small to hold all the feuds, the rest go between groups.
  const chosenBetween = sample(between, m - chosenInside.length, random)
  return makeWedding(guestNames(n), [...chosenInside, ...chosenBetween].sort(byPair))
}

/** Extra feuds on top of the tree for an average degree d (0 for easy, d = 2). */
export function treeExtraFeuds(n: number, averageDegree: number): number {
  return Math.round((Math.max(0, averageDegree - 2) * n) / 10)
}

function generateTree(n: number, averageDegree: number, seed: number): Wedding {
  const random = mulberry32(seed)
  const tree: [number, number][] = []
  const inTree = new Set<number>()
  for (let guest = 1; guest < n; guest++) {
    const parent = Math.floor(random() * guest)
    tree.push([parent, guest])
    inTree.add(parent * n + guest)
  }
  const others: [number, number][] = []
  for (let a = 0; a < n; a++) {
    for (let b = a + 1; b < n; b++) if (!inTree.has(a * n + b)) others.push([a, b])
  }
  const extra = sample(others, treeExtraFeuds(n, averageDegree), random)
  return makeWedding(guestNames(n), [...tree, ...extra].sort(byPair))
}

export function generateByDifficulty(
  n: number,
  difficulty: Difficulty,
  seed: number,
  structure: Structure = 'random',
): Wedding {
  return generateWedding({ n, averageDegree: DIFFICULTY_DEGREE[difficulty], seed, structure })
}
