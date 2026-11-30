import type { Wedding } from './types'

/**
 * Spectral tools for the feud graph: the Laplacian L = D − A, a self-contained Jacobi
 * eigenvalue solver, and what follows from the spectrum (connected components, the Fiedler
 * value and vector, the Hoffman lower bound on tables, heat diffusion e^(−tL)).
 *
 * Everything here runs in polynomial time. These are bounds and hints, never the exact answer.
 * Matrices are dense, row-major Float64Arrays of size n × n (n ≤ 60 in the app).
 */

export interface Eigendecomposition {
  n: number
  /** Eigenvalues in ascending order. */
  values: Float64Array
  /** Column j is the unit eigenvector of values[j]: component i is vectors[i * n + j]. */
  vectors: Float64Array
  sweeps: number
  /** Plane rotations applied; each one updates O(n) entries. */
  rotations: number
  converged: boolean
}

export interface JacobiOptions {
  /** Stop when the off-diagonal norm is below tolerance × max(1, ‖A‖). */
  tolerance?: number
  /** Upper limit on full cyclic sweeps. */
  maxSweeps?: number
}

export const JACOBI_TOLERANCE = 1e-12
export const JACOBI_MAX_SWEEPS = 60

/**
 * Cyclic Jacobi eigenvalue algorithm for a symmetric matrix. Each rotation zeroes one
 * off-diagonal pair; a sweep visits every pair once. Converges quadratically, and the
 * eigenvectors come out orthonormal to working precision.
 */
export function jacobiEigen(matrix: Float64Array, n: number, options: JacobiOptions = {}): Eigendecomposition {
  const tolerance = options.tolerance ?? JACOBI_TOLERANCE
  const maxSweeps = options.maxSweeps ?? JACOBI_MAX_SWEEPS
  const a = Float64Array.from(matrix)
  const v = new Float64Array(n * n)
  for (let i = 0; i < n; i++) v[i * n + i] = 1

  let total = 0
  for (let i = 0; i < n * n; i++) total += a[i] * a[i]
  const threshold = tolerance * Math.max(1, Math.sqrt(total))
  const offNorm = () => {
    let sum = 0
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) sum += a[p * n + q] * a[p * n + q]
    return Math.sqrt(2 * sum)
  }

  let sweeps = 0
  let rotations = 0
  let converged = offNorm() <= threshold
  while (!converged && sweeps < maxSweeps) {
    sweeps++
    for (let p = 0; p < n - 1; p++) {
      for (let q = p + 1; q < n; q++) {
        const apq = a[p * n + q]
        if (Math.abs(apq) < 1e-300) continue
        const theta = (a[q * n + q] - a[p * n + p]) / (2 * apq)
        // The smaller root of t² + 2θt − 1 = 0 keeps the rotation angle below π/4 (stable).
        const t = (theta >= 0 ? 1 : -1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1))
        const c = 1 / Math.sqrt(t * t + 1)
        const s = t * c
        // A ← Jᵀ A J, with J the identity except J[p][p] = J[q][q] = c, J[p][q] = s, J[q][p] = −s.
        for (let r = 0; r < n; r++) {
          const arp = a[r * n + p]
          const arq = a[r * n + q]
          a[r * n + p] = c * arp - s * arq
          a[r * n + q] = s * arp + c * arq
        }
        for (let r = 0; r < n; r++) {
          const apr = a[p * n + r]
          const aqr = a[q * n + r]
          a[p * n + r] = c * apr - s * aqr
          a[q * n + r] = s * apr + c * aqr
        }
        a[p * n + q] = 0
        a[q * n + p] = 0
        for (let r = 0; r < n; r++) {
          const vrp = v[r * n + p]
          const vrq = v[r * n + q]
          v[r * n + p] = c * vrp - s * vrq
          v[r * n + q] = s * vrp + c * vrq
        }
        rotations++
      }
    }
    converged = offNorm() <= threshold
  }

  // Sort ascending, carrying the eigenvector columns along.
  const order = Array.from({ length: n }, (_, i) => i).sort((x, y) => a[x * n + x] - a[y * n + y] || x - y)
  const values = new Float64Array(n)
  const vectors = new Float64Array(n * n)
  order.forEach((from, to) => {
    values[to] = a[from * n + from]
    for (let i = 0; i < n; i++) vectors[i * n + to] = v[i * n + from]
  })
  return { n, values, vectors, sweeps, rotations, converged }
}

/** Dense adjacency matrix of the feud graph. */
export function adjacencyMatrix(wedding: Wedding): Float64Array {
  const n = wedding.guests.length
  const m = new Float64Array(n * n)
  for (const { a, b } of wedding.feuds) {
    m[a * n + b] = 1
    m[b * n + a] = 1
  }
  return m
}

/** Dense Laplacian L = D − A (degrees on the diagonal, −1 for each feud). */
export function laplacianMatrix(wedding: Wedding): Float64Array {
  const n = wedding.guests.length
  const m = new Float64Array(n * n)
  for (const { a, b } of wedding.feuds) {
    m[a * n + b] = -1
    m[b * n + a] = -1
    m[a * n + a] += 1
    m[b * n + b] += 1
  }
  return m
}

/** Laplacian eigenvalues below this count as 0. The smallest non-zero one for n ≤ 60 is far above it. */
export const ZERO_EIGENVALUE = 1e-8

/**
 * Hoffman's lower bound on the chromatic number from the adjacency spectrum:
 * χ ≥ 1 + λ_max / (−λ_min). Returns the bound rounded up to an integer.
 * A graph with no edges has λ_min = 0 and needs 1 table (0 for no guests).
 */
export function hoffmanBound(lambdaMax: number, lambdaMin: number, guests: number): number {
  if (guests === 0) return 0
  if (lambdaMin > -1e-9) return 1
  const raw = 1 + lambdaMax / -lambdaMin
  // Values within 1e-9 of an integer are that integer: never exceed χ by a rounding error.
  return Math.max(1, Math.ceil(raw - 1e-9))
}

export interface Spectrum {
  n: number
  laplacian: Eigendecomposition
  /** Multiplicity of the Laplacian eigenvalue 0 = number of connected components. */
  components: number
  /** λ₂ of L (0 when the wedding is not connected), or null with fewer than 2 guests. */
  fiedlerValue: number | null
  /** Unit eigenvector of λ₂, sign fixed so its first clearly non-zero entry is negative. */
  fiedlerVector: Float64Array | null
  adjacencyMax: number
  adjacencyMin: number
  /** The raw Hoffman ratio 1 + λ_max / (−λ_min), or null when there are no feuds. */
  hoffmanRaw: number | null
  hoffman: number
  /** Total Jacobi sweeps and rotations of both decompositions (Laplacian and adjacency). */
  sweeps: number
  rotations: number
  converged: boolean
}

const cache = new WeakMap<Wedding, Spectrum>()

/**
 * Largest wedding the spectral tools handle. Jacobi costs O(n³) per sweep, and an imported
 * wedding (or one in a link) can have thousands of guests; above this size nothing is computed.
 */
export const SPECTRAL_MAX_GUESTS = 120

export function spectrumAvailable(wedding: Wedding): boolean {
  return wedding.guests.length <= SPECTRAL_MAX_GUESTS
}

/** The spectrum of a wedding's feud graph. Cached per wedding object. */
export function spectrumOf(wedding: Wedding): Spectrum {
  const cached = cache.get(wedding)
  if (cached) return cached
  const n = wedding.guests.length
  if (n > SPECTRAL_MAX_GUESTS) throw new Error(`Spectral tools handle at most ${SPECTRAL_MAX_GUESTS} guests`)
  const laplacian = jacobiEigen(laplacianMatrix(wedding), n)
  const adjacency = jacobiEigen(adjacencyMatrix(wedding), n)
  let components = 0
  for (let i = 0; i < n; i++) if (Math.abs(laplacian.values[i]) < ZERO_EIGENVALUE * Math.max(1, n)) components++

  let fiedlerVector: Float64Array | null = null
  if (n >= 2) {
    fiedlerVector = new Float64Array(n)
    for (let i = 0; i < n; i++) fiedlerVector[i] = laplacian.vectors[i * n + 1]
    normalizeSign(fiedlerVector)
  }
  const adjacencyMax = n ? adjacency.values[n - 1] : 0
  const adjacencyMin = n ? adjacency.values[0] : 0
  const result: Spectrum = {
    n,
    laplacian,
    components,
    fiedlerValue: n >= 2 ? Math.max(0, laplacian.values[1]) : null,
    fiedlerVector,
    adjacencyMax,
    adjacencyMin,
    hoffmanRaw: adjacencyMin < -1e-9 ? 1 + adjacencyMax / -adjacencyMin : null,
    hoffman: hoffmanBound(adjacencyMax, adjacencyMin, n),
    sweeps: laplacian.sweeps + adjacency.sweeps,
    rotations: laplacian.rotations + adjacency.rotations,
    converged: laplacian.converged && adjacency.converged,
  }
  cache.set(wedding, result)
  return result
}

/** Entries this close to 0 have no side in a spectral cut. */
export const CUT_EPSILON = 1e-9

/** Flips a vector so that its first clearly non-zero entry is negative (a stable choice of sign). */
function normalizeSign(vector: Float64Array): void {
  for (let i = 0; i < vector.length; i++) {
    if (Math.abs(vector[i]) > 1e-6) {
      if (vector[i] > 0) for (let j = 0; j < vector.length; j++) vector[j] = -vector[j]
      return
    }
  }
}

/** Side of each guest in a spectral cut: −1, +1, or 0 for entries within CUT_EPSILON of 0. */
export function cutSides(vector: Float64Array): Int8Array {
  return Int8Array.from(vector, (x) => (x > CUT_EPSILON ? 1 : x < -CUT_EPSILON ? -1 : 0))
}

/**
 * Guests in index order from smallest to largest Fiedler entry (ties by index):
 * neighbours in the graph tend to sit next to each other in this order.
 */
export function fiedlerOrder(wedding: Wedding): number[] {
  const n = wedding.guests.length
  const order = Array.from({ length: n }, (_, i) => i)
  // Too large for the eigensolver: plain index order (spectral ordering is then backtracking).
  if (!spectrumAvailable(wedding)) return order
  const vector = spectrumOf(wedding).fiedlerVector
  if (!vector) return order
  // Round so that numerically equal entries tie and fall back to the index.
  const key = Array.from(vector, (x) => Math.round(x * 1e9))
  return order.sort((x, y) => key[x] - key[y] || x - y)
}

/**
 * Heat on the feud graph after time t: x(t) = e^(−tL) e_source, computed in the eigenbasis:
 * x(t) = Σ_j e^(−λ_j t) ⟨v_j, e_source⟩ v_j. The total heat stays 1.
 */
export function heatAt(spectrum: Spectrum, source: number, t: number): Float64Array {
  const { n, values, vectors } = spectrum.laplacian
  const heat = new Float64Array(n)
  for (let j = 0; j < n; j++) {
    const lambda = Math.max(0, values[j])
    const weight = Math.exp(-lambda * t) * vectors[source * n + j]
    if (weight === 0) continue
    for (let i = 0; i < n; i++) heat[i] += weight * vectors[i * n + j]
  }
  return heat
}

/** Connected components by breadth-first search, each sorted, in order of their smallest guest. */
export function connectedComponents(wedding: Wedding): number[][] {
  const n = wedding.guests.length
  const adjacency: number[][] = Array.from({ length: n }, () => [])
  for (const { a, b } of wedding.feuds) {
    adjacency[a].push(b)
    adjacency[b].push(a)
  }
  const seen = new Uint8Array(n)
  const result: number[][] = []
  for (let start = 0; start < n; start++) {
    if (seen[start]) continue
    const members = [start]
    seen[start] = 1
    for (let i = 0; i < members.length; i++) {
      for (const next of adjacency[members[i]]) {
        if (!seen[next]) {
          seen[next] = 1
          members.push(next)
        }
      }
    }
    result.push(members.sort((x, y) => x - y))
  }
  return result
}

/**
 * The Fiedler vector of one connected component, as a full-length vector (0 outside it).
 * In a disconnected wedding the global λ₂ is 0 and its vector only separates components;
 * the slowest heat mode inside a component is that component's own Fiedler vector.
 */
export function componentFiedler(wedding: Wedding, members: number[]): { value: number; vector: Float64Array } | null {
  const n = wedding.guests.length
  const size = members.length
  if (size < 2 || size > SPECTRAL_MAX_GUESTS) return null
  const local = new Map(members.map((g, i) => [g, i]))
  const m = new Float64Array(size * size)
  for (const { a, b } of wedding.feuds) {
    const x = local.get(a)
    const y = local.get(b)
    if (x === undefined || y === undefined) continue
    m[x * size + y] = -1
    m[y * size + x] = -1
    m[x * size + x] += 1
    m[y * size + y] += 1
  }
  const decomposition = jacobiEigen(m, size)
  const vector = new Float64Array(n)
  members.forEach((g, i) => (vector[g] = decomposition.vectors[i * size + 1]))
  normalizeSign(vector)
  return { value: Math.max(0, decomposition.values[1]), vector }
}

/** One frame of heat diffusion from a unit of heat on `source`, with what the panel reports. */
export interface HeatSnapshot {
  heat: Float64Array
  /** Heat rescaled to 0..1 over the current range inside the source's component (0 outside). */
  levels: Float64Array
  /** The source's connected component. */
  members: number[]
  min: number
  max: number
  /** Guests whose sign of (heat − 1/|C|) matches the component's Fiedler cut, up to swapping sides. */
  agreement: number | null
  /** Component guests on either side of the cut (the agreement is counted over them). */
  agreementOf: number
}

/**
 * Time by which heat has nearly settled in the source's component: 5 / λ₂ of that component
 * (the slowest mode has then decayed to e⁻⁵ ≈ 0.7 %). 1 for a guest with no feuds.
 */
export function heatHorizon(wedding: Wedding, source: number): number {
  const members = connectedComponents(wedding).find((c) => c.includes(source)) ?? [source]
  const fiedler = componentFiedler(wedding, members)
  return fiedler && fiedler.value > 1e-9 ? 5 / fiedler.value : 1
}

export function heatSnapshot(wedding: Wedding, spectrum: Spectrum, source: number, t: number): HeatSnapshot {
  const heat = heatAt(spectrum, source, t)
  const members = connectedComponents(wedding).find((c) => c.includes(source)) ?? [source]
  let min = Infinity
  let max = -Infinity
  for (const g of members) {
    min = Math.min(min, heat[g])
    max = Math.max(max, heat[g])
  }
  const levels = new Float64Array(heat.length)
  const span = max - min
  for (const g of members) levels[g] = span > 1e-15 ? (heat[g] - min) / span : 0.5

  let agreement: number | null = null
  let agreementOf = 0
  const fiedler = componentFiedler(wedding, members)
  if (fiedler && t > 0) {
    const sides = cutSides(fiedler.vector)
    const mean = 1 / members.length
    let same = 0
    let opposite = 0
    for (const g of members) {
      if (sides[g] === 0) continue
      agreementOf++
      const deviation = Math.sign(heat[g] - mean)
      if (deviation === sides[g]) same++
      else if (deviation === -sides[g]) opposite++
    }
    agreement = Math.max(same, opposite)
  }
  return { heat, levels, members, min, max, agreement, agreementOf }
}
