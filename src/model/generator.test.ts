import { describe, expect, it } from 'vitest'
import { generateByDifficulty, generateWedding, guestName, GUEST_NAMES } from './generator'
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
