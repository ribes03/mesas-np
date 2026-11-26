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

export interface GeneratorParams {
  n: number
  averageDegree: number
  seed: number
}

/**
 * Random wedding with exactly round(n * averageDegree / 2) distinct feuds,
 * chosen uniformly among all pairs. Same parameters and seed => same wedding.
 */
export function generateWedding({ n, averageDegree, seed }: GeneratorParams): Wedding {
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

export function generateByDifficulty(n: number, difficulty: Difficulty, seed: number): Wedding {
  return generateWedding({ n, averageDegree: DIFFICULTY_DEGREE[difficulty], seed })
}
