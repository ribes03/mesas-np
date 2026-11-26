import { describe, expect, it } from 'vitest'
import { makeWedding } from '../model/types'
import { isComplete, isValidSeatingPlan, verify } from './verify'

const triangle = makeWedding(['A', 'B', 'C'], [[0, 1], [1, 2], [0, 2]])

describe('verify', () => {
  it('accepts a valid seating plan', () => {
    expect(verify(triangle, [1, 2, 3])).toEqual([])
    expect(isValidSeatingPlan(triangle, [1, 2, 3], 3)).toBe(true)
  })

  it('reports every feuding pair that shares a table', () => {
    expect(verify(triangle, [1, 1, 1])).toEqual([{ a: 0, b: 1 }, { a: 1, b: 2 }, { a: 0, b: 2 }])
    expect(verify(triangle, [1, 2, 1])).toEqual([{ a: 0, b: 2 }])
    expect(isValidSeatingPlan(triangle, [1, 2, 1], 3)).toBe(false)
  })

  it('ignores unseated guests in partial plans', () => {
    expect(verify(triangle, [1, 0, 0])).toEqual([])
    expect(isComplete(triangle, [1, 0, 0], 3)).toBe(false)
    expect(isValidSeatingPlan(triangle, [1, 0, 0], 3)).toBe(false)
  })

  it('rejects tables outside 1..k', () => {
    expect(isComplete(triangle, [1, 2, 4], 3)).toBe(false)
  })
})
