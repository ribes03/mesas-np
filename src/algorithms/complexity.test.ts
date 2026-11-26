import { describe, expect, it } from 'vitest'
import { backtracking } from './backtracking'
import {
  boundGrowth,
  BRUTE_FORCE_COMPLEXITY,
  innerExpression,
  isProven,
  substitute,
  VERIFY_COMPLEXITY,
} from './complexity'
import { ALGORITHMS } from './registry'
import { greedy } from './TEMPLATE'
import { twoTables } from './twoTables'

describe('complexity.evaluate', () => {
  it('verify is O(m)', () => {
    expect(VERIFY_COMPLEXITY.notation).toBe('O(m)')
    expect(VERIFY_COMPLEXITY.kind).toBe('polynomial')
    expect(VERIFY_COMPLEXITY.evaluate(40, 94, 3)).toBe(94n)
  })

  it('propagation is O(n + m)', () => {
    expect(twoTables.complexity.notation).toBe('O(n + m)')
    expect(twoTables.complexity.kind).toBe('polynomial')
    expect(twoTables.complexity.evaluate(40, 94, 2)).toBe(134n)
  })

  it('backtracking is O(k^n)', () => {
    expect(backtracking.complexity.notation).toBe('O(k^n)')
    expect(backtracking.complexity.kind).toBe('exponential')
    expect(backtracking.complexity.evaluate(40, 94, 3)).toBe(12157665459056928801n)
    expect(backtracking.complexity.evaluate(10, 0, 2)).toBe(1024n)
  })

  it('trying every plan is k^n', () => {
    expect(BRUTE_FORCE_COMPLEXITY.evaluate(60, 0, 3)).toBe(3n ** 60n)
  })

  it('the template declares a bound too', () => {
    expect(greedy.complexity.evaluate(5, 7, 3)).toBe(12n)
  })

  it('every registered algorithm declares a valid complexity', () => {
    for (const a of ALGORITHMS) {
      expect(['polynomial', 'exponential']).toContain(a.complexity.kind)
      expect(a.complexity.explanationKey).toMatch(/^complexity\./)
      expect(typeof a.complexity.evaluate(10, 20, 3)).toBe('bigint')
    }
  })
})

describe('notation helpers', () => {
  it('extracts and substitutes the expression', () => {
    expect(innerExpression('O(n + m)')).toBe('n + m')
    expect(substitute('O(n + m)', { n: 40, m: 94 })).toBe('40 + 94')
    expect(substitute('O(k^n)', { n: 40, k: 3 })).toBe('3^40')
    expect(substitute('O(k^n)', { k: 3 }, true)).toBe('O(3^n)')
  })

  it('knows when there is no proven bound', () => {
    expect(isProven(twoTables.complexity)).toBe(true)
    expect(isProven({ ...twoTables.complexity, notation: 'unknown' })).toBe(false)
  })

  it('describes how a bound grows with one more guest', () => {
    const poly = boundGrowth(twoTables.complexity, { n: 40, m: 94 }, { n: 41, m: 96 }, 2)
    expect(poly.delta).toBe(3n)
    const expo = boundGrowth(backtracking.complexity, { n: 40, m: 94 }, { n: 41, m: 96 }, 3)
    expect(expo.factor).toBe(3n)
    const shrink = boundGrowth(backtracking.complexity, { n: 41, m: 96 }, { n: 40, m: 94 }, 3)
    expect(shrink.factor).toBe(-3n)
  })
})
