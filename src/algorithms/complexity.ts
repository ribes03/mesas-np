import type { Complexity } from './events'

/** Checking a complete seating plan: one pass over the feuds. */
export const VERIFY_COMPLEXITY: Complexity = {
  notation: 'O(m)',
  kind: 'polynomial',
  explanationKey: 'complexity.verify',
  evaluate: (_n, m) => BigInt(m),
}

/** Trying every possible seating plan: k choices for each of the n guests. */
export const BRUTE_FORCE_COMPLEXITY: Complexity = {
  notation: 'O(k^n)',
  kind: 'exponential',
  explanationKey: 'complexity.bruteForce',
  evaluate: (n, _m, k) => BigInt(k) ** BigInt(n),
}

export const UNKNOWN_NOTATION = 'unknown'

export function isProven(complexity: Complexity): boolean {
  return complexity.notation !== UNKNOWN_NOTATION
}

/** The expression inside O(...), e.g. "n + m" for "O(n + m)". */
export function innerExpression(notation: string): string {
  const match = /^O\((.*)\)$/.exec(notation.trim())
  return match ? match[1] : notation
}

/**
 * Replaces the letters n, m and k in a notation with values, e.g.
 * ("O(n + m)", {n: 40, m: 94}) -> "40 + 94" and ("O(k^n)", {k: 3}) -> "O(3^n)" when `keepO`.
 */
export function substitute(
  notation: string,
  values: { n?: number; m?: number; k?: number },
  keepO = false,
): string {
  const text = keepO ? notation : innerExpression(notation)
  return text.replace(/\b[nmk]\b/g, (letter) => {
    const value = values[letter as 'n' | 'm' | 'k']
    return value === undefined ? letter : String(value)
  })
}

export interface BoundGrowth {
  kind: Complexity['kind']
  before: bigint
  after: bigint
  /** after - before */
  delta: bigint
  /** after / before, when it is a whole number (exponential bounds); otherwise null. */
  factor: bigint | null
}

/** How a bound changes between two weddings (used when the guest count changes). */
export function boundGrowth(
  complexity: Complexity,
  before: { n: number; m: number },
  after: { n: number; m: number },
  k: number,
): BoundGrowth {
  const b = complexity.evaluate(before.n, before.m, k)
  const a = complexity.evaluate(after.n, after.m, k)
  const factor = b > 0n && a % b === 0n ? a / b : b > 0n && b % a === 0n && a > 0n ? -(b / a) : null
  return { kind: complexity.kind, before: b, after: a, delta: a - b, factor }
}
