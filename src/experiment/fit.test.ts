import { describe, expect, it } from 'vitest'
import { exponentialFit, linearFit } from './fit'

describe('linearFit', () => {
  it('recovers the slope of y = a·n', () => {
    const points = [6, 8, 10, 12].map((x) => ({ x, y: 2.5 * x }))
    expect(linearFit(points)).toBeCloseTo(2.5, 10)
  })

  it('gives the least-squares slope for noisy data', () => {
    expect(linearFit([{ x: 1, y: 1 }, { x: 2, y: 5 }])).toBeCloseTo(11 / 5, 10)
  })

  it('returns NaN without data', () => {
    expect(linearFit([])).toBeNaN()
  })
})

describe('exponentialFit', () => {
  it('recovers c and b of y = c·b^n', () => {
    const points = [6, 8, 10, 12, 14].map((x) => ({ x, y: 3 * 1.7 ** x }))
    const { c, b } = exponentialFit(points)
    expect(b).toBeCloseTo(1.7, 10)
    expect(c).toBeCloseTo(3, 8)
  })

  it('skips non-positive values and needs two points', () => {
    expect(exponentialFit([{ x: 1, y: 0 }, { x: 2, y: 4 }]).b).toBeNaN()
    expect(exponentialFit([{ x: 1, y: 2 }, { x: 2, y: 4 }, { x: 3, y: 0 }]).b).toBeCloseTo(2, 10)
  })
})
