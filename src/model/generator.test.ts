/// <reference types="node" />
import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import {
  defaultGroupCount,
  generateByDifficulty,
  generateWedding,
  guestName,
  GUEST_NAMES,
  treeExtraFeuds,
} from './generator'
import { mulberry32 } from './random'

describe('mulberry32', () => {
  it('produces the same sequence for the same seed', () => {
    const a = mulberry32(42)
    const b = mulberry32(42)
    for (let i = 0; i < 100; i++) expect(a()).toBe(b())
  })

  it('produces values in [0, 1)', () => {
    const random = mulberry32(7)
    for (let i = 0; i < 1000; i++) {
      const x = random()
      expect(x).toBeGreaterThanOrEqual(0)
      expect(x).toBeLessThan(1)
    }
  })
})

describe('generateWedding', () => {
  it('is deterministic for the same seed', () => {
    const params = { n: 40, averageDegree: 4.7, seed: 123 }
    expect(generateWedding(params)).toEqual(generateWedding(params))
  })

  it('gives different weddings for different seeds', () => {
    const a = generateWedding({ n: 40, averageDegree: 4.7, seed: 1 })
    const b = generateWedding({ n: 40, averageDegree: 4.7, seed: 2 })
    expect(a.feuds).not.toEqual(b.feuds)
  })

  it('creates round(n * degree / 2) distinct feuds with a < b', () => {
    const wedding = generateWedding({ n: 30, averageDegree: 4.7, seed: 9 })
    expect(wedding.feuds).toHaveLength(Math.round((30 * 4.7) / 2))
    const keys = new Set(wedding.feuds.map((f) => `${f.a}-${f.b}`))
    expect(keys.size).toBe(wedding.feuds.length)
    for (const f of wedding.feuds) expect(f.a).toBeLessThan(f.b)
  })

  it('caps the number of feuds at every possible pair', () => {
    const wedding = generateWedding({ n: 5, averageDegree: 100, seed: 1 })
    expect(wedding.feuds).toHaveLength(10)
  })

  it('uses the difficulty presets', () => {
    expect(generateByDifficulty(20, 'easy', 1).feuds).toHaveLength(20)
    expect(generateByDifficulty(20, 'hard', 1).feuds).toHaveLength(47)
    expect(generateByDifficulty(20, 'impossible', 1).feuds).toHaveLength(70)
  })
})

describe('guest names', () => {
  it('has 30 names in alphabetical order', () => {
    expect(GUEST_NAMES).toHaveLength(30)
    expect([...GUEST_NAMES].sort()).toEqual(GUEST_NAMES)
    expect(GUEST_NAMES.slice(0, 2)).toEqual(['Ana', 'Ben'])
  })

  it('falls back to "Guest N" after the list', () => {
    expect(guestName(29)).toBe('Zoe')
    expect(guestName(30)).toBe('Guest 31')
  })
})

describe('wedding structures', () => {
  it('leaves every random wedding exactly as it was before structures existed', () => {
    // Fingerprint of 48 weddings taken from the generator before the structure option was added.
    const parts: string[] = []
    for (const d of ['easy', 'hard', 'impossible'] as const) {
      for (const n of [4, 12, 30, 60]) {
        for (const seed of [0, 1, 7, 123456]) {
          const wedding = generateByDifficulty(n, d, seed)
          expect(generateByDifficulty(n, d, seed, 'random')).toEqual(wedding)
          parts.push(`${d}/${n}/${seed}:` + wedding.feuds.map((f) => `${f.a}-${f.b}`).join(','))
        }
      }
    }
    const fingerprint = createHash('sha256').update(parts.join('\n')).digest('hex')
    expect(fingerprint).toBe('343417c4dd5f55144768c1a53605045c30f49e654a09d8f1f9a43cef214c8866')
  })

  it('clustered: dense groups of consecutive guests and a few feuds between groups', () => {
    for (const seed of [1, 2, 3]) {
      const n = 40
      const wedding = generateByDifficulty(n, 'hard', seed, 'clustered')
      const groups = defaultGroupCount(n)
      const groupOf = (g: number) => Math.min(groups - 1, Math.floor((g * groups) / n))
      const between = wedding.feuds.filter((f) => groupOf(f.a) !== groupOf(f.b))
      expect(groups).toBe(5)
      expect(between).toHaveLength(groups)
      expect(wedding.feuds).toHaveLength(Math.round((n * 4.7) / 2))
      expect(generateByDifficulty(n, 'hard', seed, 'clustered')).toEqual(wedding)
    }
    const custom = generateWedding({ n: 30, averageDegree: 4, seed: 9, structure: 'clustered', groups: 3, bridges: 1 })
    expect(custom.feuds.filter((f) => Math.floor((f.a * 3) / 30) !== Math.floor((f.b * 3) / 30))).toHaveLength(1)
  })

  it('tree: a spanning tree plus a few extra feuds set by the difficulty', () => {
    for (const d of ['easy', 'hard', 'impossible'] as const) {
      const n = 40
      const wedding = generateByDifficulty(n, d, 5, 'tree')
      const extra = treeExtraFeuds(n, { easy: 2, hard: 4.7, impossible: 7 }[d])
      expect(wedding.feuds).toHaveLength(n - 1 + extra)
      // Connected: every guest reaches guest 0.
      const adjacency = wedding.guests.map(() => [] as number[])
      for (const f of wedding.feuds) {
        adjacency[f.a].push(f.b)
        adjacency[f.b].push(f.a)
      }
      const seen = new Set([0])
      const queue = [0]
      while (queue.length) {
        for (const v of adjacency[queue.shift()!]) {
          if (seen.has(v)) continue
          seen.add(v)
          queue.push(v)
        }
      }
      expect(seen.size).toBe(n)
    }
    expect(treeExtraFeuds(40, 2)).toBe(0)
  })
})
