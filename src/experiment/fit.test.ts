import { describe, expect, it } from 'vitest'
import { exponentialFit, fitGrowth, linearFit, MIN_FIT_SIZES, wallShift } from './fit'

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

describe('fitGrowth', () => {
  const exp = (n: number, capped = false) => ({ n, median: 3 * 1.5 ** n, capped })

  it('leaves out sizes whose median hit the step limit', () => {
    // The capped sizes sit far below the true curve: including them would bend b down.
    const points = [6, 8, 10, 12, 14].map((n) => exp(n)).concat([
      { n: 16, median: 1000, capped: true },
      { n: 18, median: 1000, capped: true },
    ])
    const fit = fitGrowth(points, 'exponential')
    expect(fit.status).toBe('fitted')
    if (fit.status !== 'fitted' || fit.kind !== 'exponential') throw new Error('expected an exponential fit')
    expect(fit.b).toBeCloseTo(1.5, 10)
    expect(fit.sizes).toBe(5)
    expect(fit.maxN).toBe(14)
  })

  it('fits a line through the origin for polynomial series', () => {
    const fit = fitGrowth([6, 8, 10, 12].map((n) => ({ n, median: 2 * n, capped: false })), 'polynomial')
    if (fit.status !== 'fitted' || fit.kind !== 'linear') throw new Error('expected a linear fit')
    expect(fit.a).toBeCloseTo(2, 10)
    expect(fit.sizes).toBe(4)
    expect(fit.maxN).toBe(12)
  })

  it('fits only below the wall, even if a larger size happens to finish', () => {
    const points = [6, 8, 10, 12, 14].map((n) => exp(n)).concat([exp(16, true), { n: 18, median: 5, capped: false }])
    const fit = fitGrowth(points, 'exponential')
    if (fit.status !== 'fitted' || fit.kind !== 'exponential') throw new Error('expected an exponential fit')
    expect(fit.b).toBeCloseTo(1.5, 10)
    expect([fit.minN, fit.maxN, fit.sizes]).toEqual([6, 14, 5])
  })

  it('refuses to fit with fewer than four usable sizes', () => {
    expect(MIN_FIT_SIZES).toBe(4)
    const points = [exp(6), exp(8), exp(10), exp(12, true), exp(14, true)]
    expect(fitGrowth(points, 'exponential')).toEqual({ status: 'tooFewSizes', sizes: 3 })
  })
})

describe('wallShift', () => {
  it('turns a 10× larger limit into ln 10 / ln b more guests', () => {
    expect(wallShift(10)).toBeCloseTo(1, 10)
    expect(wallShift(Math.sqrt(10))).toBeCloseTo(2, 10)
    expect(wallShift(1.2)).toBeCloseTo(12.63, 2)
    expect(wallShift(2, 4)).toBeCloseTo(2, 10)
  })

  it('says nothing when there is no growth', () => {
    expect(wallShift(1)).toBeNaN()
    expect(wallShift(0.9)).toBeNaN()
  })
})
