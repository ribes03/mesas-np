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
