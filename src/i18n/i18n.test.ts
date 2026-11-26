import { describe, expect, it } from 'vitest'
import { VERIFY_COMPLEXITY, BRUTE_FORCE_COMPLEXITY } from '../algorithms/complexity'
import { ALGORITHMS } from '../algorithms/registry'
import { greedy } from '../algorithms/TEMPLATE'
import { hasMessage, t } from './index'

describe('t', () => {
  it('fills placeholders', () => {
    expect(t('manual.checked', { count: 94, notation: 'O(m)' })).toBe('Checked 94 feuds · O(m)')
  })

  it('returns unknown keys unchanged', () => {
    expect(t('no.such.key')).toBe('no.such.key')
  })

  it('has an explanation for every complexity', () => {
    for (const c of [...ALGORITHMS.map((a) => a.complexity), greedy.complexity, VERIFY_COMPLEXITY, BRUTE_FORCE_COMPLEXITY]) {
      expect(hasMessage(c.explanationKey)).toBe(true)
    }
  })
})
