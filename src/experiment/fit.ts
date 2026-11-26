export interface Point {
  x: number
  y: number
}

/** Least-squares fit of y ≈ a·x (a line through the origin). Returns a. */
export function linearFit(points: Point[]): number {
  let xy = 0
  let xx = 0
  for (const { x, y } of points) {
    xy += x * y
    xx += x * x
  }
  return xx === 0 ? NaN : xy / xx
}

/**
 * Fit of y ≈ c·b^x by least squares on log(y), i.e. a straight line on a log scale.
 * Points with y <= 0 are skipped. Returns NaNs with fewer than two usable points.
 */
export function exponentialFit(points: Point[]): { c: number; b: number } {
  const usable = points.filter((p) => p.y > 0)
  const count = usable.length
  if (count < 2) return { c: NaN, b: NaN }
  const meanX = usable.reduce((s, p) => s + p.x, 0) / count
  const meanLog = usable.reduce((s, p) => s + Math.log(p.y), 0) / count
  let sxy = 0
  let sxx = 0
  for (const p of usable) {
    sxy += (p.x - meanX) * (Math.log(p.y) - meanLog)
    sxx += (p.x - meanX) ** 2
  }
  if (sxx === 0) return { c: NaN, b: NaN }
  const slope = sxy / sxx
  return { b: Math.exp(slope), c: Math.exp(meanLog - slope * meanX) }
}

/** Fewest sizes with an uncapped median needed before a growth curve is fitted. */
export const MIN_FIT_SIZES = 4

export interface FitInput {
  n: number
  median: number
  /** The median rests on a run that hit the step limit. */
  capped: boolean
}

export type GrowthFit =
  | { status: 'fitted'; kind: 'linear'; a: number; sizes: number; maxN: number }
  | { status: 'fitted'; kind: 'exponential'; c: number; b: number; sizes: number; maxN: number }
  | { status: 'tooFewSizes'; sizes: number }

/**
 * Fits measured growth: y ≈ a·n for polynomial series, y ≈ c·bⁿ for exponential ones.
 * Sizes whose median is capped by the step limit are left out (their true median is
 * unknown and larger), so they cannot pull the fit down. With fewer than MIN_FIT_SIZES
 * usable sizes no curve is fitted.
 */
export function fitGrowth(points: FitInput[], kind: 'polynomial' | 'exponential'): GrowthFit {
  const usable = points.filter((p) => !p.capped && p.median > 0).map((p) => ({ x: p.n, y: p.median }))
  if (usable.length < MIN_FIT_SIZES) return { status: 'tooFewSizes', sizes: usable.length }
  const maxN = Math.max(...usable.map((p) => p.x))
  if (kind === 'polynomial') {
    return { status: 'fitted', kind: 'linear', a: linearFit(usable), sizes: usable.length, maxN }
  }
  const { c, b } = exponentialFit(usable)
  return { status: 'fitted', kind: 'exponential', c, b, sizes: usable.length, maxN }
}
