import { describe, expect, it } from 'vitest'
import { formatBigCount, searchSpaceSize } from './searchSpace'

describe('search space', () => {
  it('computes k^n exactly', () => {
    expect(searchSpaceSize(2, 10)).toBe(1024n)
    expect(searchSpaceSize(3, 60)).toBe(42391158275216203514294433201n)
  })

  it('groups digits for small numbers', () => {
    expect(formatBigCount(1024n)).toBe('1,024')
    expect(formatBigCount(999_999_999_999n)).toBe('999,999,999,999')
  })

  it('uses scientific notation for large numbers', () => {
    expect(formatBigCount(searchSpaceSize(3, 60))).toBe('4.24 × 10^28')
    expect(formatBigCount(9_999_999_999_999n)).toBe('1.00 × 10^13')
    expect(formatBigCount(searchSpaceSize(2, 40))).toBe('1.10 × 10^12')
  })

  it('uses the locale separators', () => {
    expect(formatBigCount(1_204_551n, 'es-ES')).toBe('1.204.551')
    expect(formatBigCount(1024n, 'es-ES')).toBe('1.024')
    expect(formatBigCount(searchSpaceSize(3, 60), 'es-ES')).toBe('4,24 × 10^28')
  })
})
