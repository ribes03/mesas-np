import { describe, expect, it } from 'vitest'
import { backtracking } from '../algorithms/backtracking'
import { runToEnd } from '../algorithms/runner'
import {
  decodeWeddingCompact,
  encodeWeddingCompact,
  parseWeddingFile,
  seatingPlanToJson,
  weddingFromDimacs,
  weddingFromJson,
  weddingToDimacs,
  weddingToJson,
} from './format'
import { generateByDifficulty } from './generator'
import { makeWedding } from './types'

const samples = [1, 2, 3, 4, 5].map((seed) => generateByDifficulty(25, 'hard', seed))

describe('JSON round trip', () => {
  it('exports and imports the same wedding', () => {
    for (const wedding of samples) expect(weddingFromJson(weddingToJson(wedding))).toEqual(wedding)
  })

  it('keeps custom guest names', () => {
    const wedding = makeWedding(['Alice', 'Bob', 'Cleo'], [[0, 1], [1, 2]])
    expect(weddingFromJson(weddingToJson(wedding))).toEqual(wedding)
  })

  it('rejects malformed files', () => {
    expect(() => weddingFromJson('not json')).toThrow(/error.notJson/)
    expect(() => weddingFromJson('{"guests": [1], "feuds": []}')).toThrow(/error.guestsList/)
    expect(() => weddingFromJson('{"guests": ["A"], "feuds": [[0, 5]]}')).toThrow(/error.unknownGuest/)
  })
})

describe('DIMACS .col round trip', () => {
  it('exports and imports the same wedding', () => {
    for (const wedding of samples) expect(weddingFromDimacs(weddingToDimacs(wedding))).toEqual(wedding)
  })

  it('writes the p line and 1-based e lines', () => {
    const wedding = makeWedding(['A', 'B', 'C'], [[0, 2]])
    expect(weddingToDimacs(wedding)).toContain('p edge 3 1\ne 1 3\n')
  })

  it('reads published-style files with comments, p col and duplicate edges', () => {
    const text = 'c a comment\np col 4 4\ne 1 2\ne 2 1\ne 2 3\ne 3 4\n'
    const wedding = weddingFromDimacs(text)
    expect(wedding.guests).toHaveLength(4)
    expect(wedding.feuds).toEqual([{ a: 0, b: 1 }, { a: 1, b: 2 }, { a: 2, b: 3 }])
  })

  it('rejects edges outside the declared node range', () => {
    expect(() => weddingFromDimacs('p edge 2 1\ne 1 3\n')).toThrow(/error.dimacsBadEdge/)
    expect(() => weddingFromDimacs('e 1 2\n')).toThrow(/error.dimacsEdgeBeforeHeader/)
  })

  it('gives the same verdict after export and import', () => {
    for (const wedding of samples) {
      const reimported = parseWeddingFile('wedding.col', weddingToDimacs(wedding))
      expect(runToEnd(backtracking, reimported, 3).result).toBe(runToEnd(backtracking, wedding, 3).result)
    }
  })
})

describe('parseWeddingFile', () => {
  it('detects the format from the content when the extension is unknown', () => {
    const wedding = samples[0]
    expect(parseWeddingFile('x', weddingToJson(wedding))).toEqual(wedding)
    expect(parseWeddingFile('x', weddingToDimacs(wedding))).toEqual(wedding)
  })
})

describe('compact URL encoding', () => {
  it('round trips', () => {
    for (const wedding of samples) expect(decodeWeddingCompact(encodeWeddingCompact(wedding))).toEqual(wedding)
  })

  it('handles weddings without feuds', () => {
    const wedding = makeWedding(['Ana', 'Ben', 'Bo', 'Carla'], [])
    expect(decodeWeddingCompact(encodeWeddingCompact(wedding))).toEqual(wedding)
  })

  it('rejects malformed input', () => {
    expect(() => decodeWeddingCompact('???')).toThrow()
  })

  it('rejects absurd guest counts before allocating them', () => {
    expect(() => decodeWeddingCompact('zzzzzzzz.')).toThrow(/error.tooManyGuests/)
    expect(() => weddingFromDimacs('p edge 99999999 0\n')).toThrow(/error.tooManyGuests/)
  })
})

describe('seatingPlanToJson', () => {
  it('lists every guest with their table', () => {
    const wedding = makeWedding(['A', 'B'], [[0, 1]])
    const data = JSON.parse(seatingPlanToJson(wedding, [1, 2], 2, 'propagation'))
    expect(data.tables).toBe(2)
    expect(data.algorithm).toBe('propagation')
    expect(data.seating).toEqual([
      { guest: 0, name: 'A', table: 1 },
      { guest: 1, name: 'B', table: 2 },
    ])
  })
})
