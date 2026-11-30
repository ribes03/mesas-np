import { describe, expect, it } from 'vitest'
import { chromaticNumber } from '../algorithms/chromatic'
import { DIFFICULTY_DEGREE, generateWedding, STRUCTURES, type Structure } from './generator'
import {
  adjacencyMatrix,
  componentFiedler,
  connectedComponents,
  cutSides,
  fiedlerOrder,
  heatAt,
  heatHorizon,
  heatSnapshot,
  hoffmanBound,
  jacobiEigen,
  laplacianMatrix,
  SPECTRAL_MAX_GUESTS,
  spectrumAvailable,
  spectrumOf,
} from './spectral'
import { makeWedding, type Wedding } from './types'

const names = (n: number) => Array.from({ length: n }, (_, i) => `G${i}`)
const complete = (n: number) => {
  const pairs: [number, number][] = []
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) pairs.push([a, b])
  return makeWedding(names(n), pairs)
}
const cycle = (n: number) => makeWedding(names(n), Array.from({ length: n }, (_, i) => [i, (i + 1) % n] as [number, number]))

/** Many weddings: every structure and difficulty, several sizes and seeds. */
function sampleWeddings(sizes: number[], seeds: number): { wedding: Wedding; label: string }[] {
  const out: { wedding: Wedding; label: string }[] = []
  for (const structure of STRUCTURES as Structure[]) {
    for (const [difficulty, averageDegree] of Object.entries(DIFFICULTY_DEGREE)) {
      for (const n of sizes) {
        for (let seed = 1; seed <= seeds; seed++) {
          out.push({
            wedding: generateWedding({ n, averageDegree, seed, structure }),
            label: `${structure} ${difficulty} n=${n} seed=${seed}`,
          })
        }
      }
    }
  }
  return out
}

describe('jacobiEigen', () => {
  it('reconstructs the matrix from its eigendecomposition (V Λ Vᵀ = A) and V is orthonormal', () => {
    for (const { wedding, label } of sampleWeddings([5, 17, 40], 2)) {
      for (const matrix of [laplacianMatrix(wedding), adjacencyMatrix(wedding)]) {
        const n = wedding.guests.length
        const { values, vectors, converged } = jacobiEigen(matrix, n)
        expect(converged, label).toBe(true)
        let worst = 0
        let worstOrtho = 0
        for (let i = 0; i < n; i++) {
          for (let j = 0; j < n; j++) {
            let sum = 0
            let dot = 0
            for (let l = 0; l < n; l++) {
              sum += vectors[i * n + l] * values[l] * vectors[j * n + l]
              dot += vectors[l * n + i] * vectors[l * n + j]
            }
            worst = Math.max(worst, Math.abs(sum - matrix[i * n + j]))
            worstOrtho = Math.max(worstOrtho, Math.abs(dot - (i === j ? 1 : 0)))
          }
        }
        expect(worst, label).toBeLessThan(1e-9)
        expect(worstOrtho, label).toBeLessThan(1e-9)
      }
    }
  })

  it('returns eigenvalues in ascending order and handles tiny matrices', () => {
    const { values } = jacobiEigen(Float64Array.from([2, 1, 1, 2]), 2)
    expect(values[0]).toBeCloseTo(1, 12)
    expect(values[1]).toBeCloseTo(3, 12)
    expect(jacobiEigen(new Float64Array(0), 0).values.length).toBe(0)
    expect(jacobiEigen(Float64Array.from([5]), 1).values[0]).toBe(5)
  })

  it('knows the spectra of complete graphs and cycles', () => {
    // K_n: Laplacian eigenvalues 0 and n (n − 1 times).
    const k6 = spectrumOf(complete(6))
    expect(k6.laplacian.values[0]).toBeCloseTo(0, 10)
    for (let i = 1; i < 6; i++) expect(k6.laplacian.values[i]).toBeCloseTo(6, 10)
    // C_n: λ₂ = 2 − 2 cos(2π / n).
    const c9 = spectrumOf(cycle(9))
    expect(c9.fiedlerValue!).toBeCloseTo(2 - 2 * Math.cos((2 * Math.PI) / 9), 10)
  })
})

describe('spectrum', () => {
  it('multiplicity of eigenvalue 0 equals the number of connected components found by traversal', () => {
    const weddings = sampleWeddings([4, 9, 16, 31, 60], 4)
    let disconnected = 0
    for (const { wedding, label } of weddings) {
      const components = connectedComponents(wedding).length
      if (components > 1) disconnected++
      expect(spectrumOf(wedding).components, label).toBe(components)
    }
    // The sample really exercises both cases.
    expect(disconnected).toBeGreaterThan(20)
    expect(disconnected).toBeLessThan(weddings.length)
  })

  it('has λ₂ = 0 exactly when the wedding is disconnected', () => {
    for (const { wedding, label } of sampleWeddings([12, 30], 3)) {
      const { fiedlerValue, components } = spectrumOf(wedding)
      if (components > 1) expect(fiedlerValue!, label).toBeLessThan(1e-7)
      else expect(fiedlerValue!, label).toBeGreaterThan(1e-4)
    }
  })

  it('Hoffman never exceeds the true minimum number of tables on small weddings solved exhaustively', () => {
    let tight = 0
    let checked = 0
    for (const { wedding, label } of sampleWeddings([4, 6, 8, 10, 11], 6)) {
      const chi = chromaticNumber(wedding, Infinity)!
      const { hoffman } = spectrumOf(wedding)
      expect(hoffman, label).toBeLessThanOrEqual(chi)
      checked++
      if (hoffman === chi) tight++
    }
    expect(checked).toBeGreaterThan(200)
    expect(tight).toBeGreaterThan(0)
  })

  it('Hoffman is exact on complete graphs, odd cycles and bipartite graphs (no rounding overshoot)', () => {
    for (let n = 2; n <= 12; n++) expect(spectrumOf(complete(n)).hoffman).toBe(n)
    expect(spectrumOf(cycle(5)).hoffman).toBe(3)
    expect(spectrumOf(cycle(8)).hoffman).toBe(2)
  })

  it('refuses weddings too large for the eigensolver instead of freezing the page', () => {
    const big = makeWedding(names(SPECTRAL_MAX_GUESTS + 1), [[0, 1]])
    expect(spectrumAvailable(big)).toBe(false)
    expect(() => spectrumOf(big)).toThrow()
    expect(fiedlerOrder(big)).toEqual(Array.from({ length: SPECTRAL_MAX_GUESTS + 1 }, (_, i) => i))
    expect(chromaticNumber(generateWedding({ n: 60, averageDegree: 7, seed: 1 }), 50)).toBeNull()
  })

  it('guards degenerate graphs', () => {
    expect(hoffmanBound(0, 0, 0)).toBe(0)
    expect(hoffmanBound(0, 0, 5)).toBe(1)
    const empty = spectrumOf(makeWedding(names(5), []))
    expect(empty.hoffman).toBe(1)
    expect(empty.hoffmanRaw).toBeNull()
    expect(empty.components).toBe(5)
    const single = spectrumOf(makeWedding(names(1), []))
    expect(single.fiedlerValue).toBeNull()
    expect(single.fiedlerVector).toBeNull()
  })

  it('the Fiedler cut separates two cliques joined by one feud', () => {
    const pairs: [number, number][] = []
    for (let a = 0; a < 5; a++) for (let b = a + 1; b < 5; b++) pairs.push([a, b], [a + 5, b + 5])
    pairs.push([4, 5])
    const sides = cutSides(spectrumOf(makeWedding(names(10), pairs)).fiedlerVector!)
    expect(new Set(sides.slice(0, 5))).toEqual(new Set([-1]))
    expect(new Set(sides.slice(5))).toEqual(new Set([1]))
  })

  it('fiedlerOrder is a permutation of the guests', () => {
    const wedding = generateWedding({ n: 30, averageDegree: 4.7, seed: 3 })
    expect([...fiedlerOrder(wedding)].sort((a, b) => a - b)).toEqual(Array.from({ length: 30 }, (_, i) => i))
  })
})

describe('heat diffusion', () => {
  it('starts as a unit on the source, conserves heat and settles at 1/|C| inside its component, 0 outside', () => {
    for (const { wedding, label } of sampleWeddings([10, 24], 2)) {
      const spectrum = spectrumOf(wedding)
      const components = connectedComponents(wedding)
      const source = 3
      const own = components.find((c) => c.includes(source))!
      const start = heatAt(spectrum, source, 0)
      for (let i = 0; i < start.length; i++) expect(start[i], label).toBeCloseTo(i === source ? 1 : 0, 9)
      for (const t of [0.1, 1, 10]) {
        const heat = heatAt(spectrum, source, t)
        expect(heat.reduce((a, b) => a + b, 0), label).toBeCloseTo(1, 9)
        for (let i = 0; i < heat.length; i++) if (!own.includes(i)) expect(Math.abs(heat[i]), label).toBeLessThan(1e-9)
      }
      const late = heatAt(spectrum, source, 1e6)
      for (const g of own) expect(late[g], label).toBeCloseTo(1 / own.length, 6)
    }
  })

  it('late heat differences follow the Fiedler cut of the source component', () => {
    const wedding = generateWedding({ n: 18, averageDegree: 4.7, seed: 2, structure: 'clustered' })
    const members = connectedComponents(wedding).find((c) => c.includes(0))!
    const fiedler = componentFiedler(wedding, members)!
    const heat = heatAt(spectrumOf(wedding), 0, 4 / fiedler.value)
    const mean = 1 / members.length
    const sides = cutSides(fiedler.vector)
    let same = 0
    for (const g of members) if (Math.sign(heat[g] - mean) === sides[g]) same++
    expect(Math.max(same, members.length - same)).toBe(members.length)
  })
})

describe('heat snapshot', () => {
  it('rescales heat inside the source component and agrees with the Fiedler cut once settled', () => {
    const wedding = generateWedding({ n: 18, averageDegree: 4.7, seed: 1, structure: 'clustered' })
    const spectrum = spectrumOf(wedding)
    const horizon = heatHorizon(wedding, 0)
    const early = heatSnapshot(wedding, spectrum, 0, 0)
    expect(early.levels[0]).toBe(1)
    expect(early.agreement).toBeNull()
    const late = heatSnapshot(wedding, spectrum, 0, horizon)
    expect(Math.min(...late.levels)).toBeCloseTo(0, 12)
    expect(Math.max(...late.levels)).toBeCloseTo(1, 12)
    expect(late.agreement).toBe(late.agreementOf)
    expect(late.agreementOf).toBe(18)
  })

  it('keeps heat inside a guest with no feuds', () => {
    const wedding = makeWedding(names(4), [[1, 2]])
    expect(heatHorizon(wedding, 0)).toBe(1)
    const snap = heatSnapshot(wedding, spectrumOf(wedding), 0, 3)
    expect(snap.members).toEqual([0])
    expect(snap.heat[0]).toBeCloseTo(1, 12)
    expect(snap.agreement).toBeNull()
  })
})
