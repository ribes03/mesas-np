import { describe, expect, it } from 'vitest'
import { BRUTE_FORCE_COMPLEXITY, VERIFY_COMPLEXITY } from '../algorithms/complexity'
import { ALGORITHMS } from '../algorithms/registry'
import { greedy } from '../algorithms/TEMPLATE'
import { en } from './en'
import { es } from './es'
import { createI18n, detectLanguage, hasMessage, translate } from './index'

const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort()

describe('translate', () => {
  it('fills placeholders', () => {
    expect(translate('en', 'manual.checked', { count: 94, notation: 'O(m)' })).toBe('Checked 94 feuding pairs · O(m)')
    const spanish = translate('es', 'manual.checked', { count: 94, notation: 'O(m)' })
    expect(spanish).toBe(es['manual.checked'].replace('{count}', '94').replace('{notation}', 'O(m)'))
    expect(spanish).not.toBe(translate('en', 'manual.checked', { count: 94, notation: 'O(m)' }))
  })

  it('returns unknown keys unchanged', () => {
    expect(translate('en', 'no.such.key')).toBe('no.such.key')
  })
})

describe('dictionaries', () => {
  it('have the same keys and the same placeholders in both languages', () => {
    expect(Object.keys(es).sort()).toEqual(Object.keys(en).sort())
    for (const key of Object.keys(en) as (keyof typeof en)[]) {
      expect(es[key].trim(), key).not.toBe('')
      expect(placeholders(es[key]), key).toEqual(placeholders(en[key]))
    }
  })

  it('have the texts of every algorithm and bound', () => {
    for (const a of [...ALGORITHMS, greedy]) {
      for (const key of [a.nameKey, a.descriptionKey, a.complexity.explanationKey]) expect(hasMessage(key), key).toBe(true)
    }
    for (const c of [VERIFY_COMPLEXITY, BRUTE_FORCE_COMPLEXITY]) expect(hasMessage(c.explanationKey)).toBe(true)
  })
})

describe('number formatting', () => {
  it('groups digits in the style of each language', () => {
    expect(createI18n('en').formatNumber(1_204_551)).toBe('1,204,551')
    expect(createI18n('es').formatNumber(1_204_551)).toBe('1.204.551')
    expect(createI18n('es').formatNumber(1234)).toBe('1.234')
    expect(createI18n('es').formatNumber(2.5, 2)).toBe('2,50')
  })
})

describe('detectLanguage', () => {
  it('prefers the URL, then the saved choice, then the browser', () => {
    expect(detectLanguage({ urlLang: 'es', stored: 'en', browser: 'en-US' })).toBe('es')
    expect(detectLanguage({ urlLang: null, stored: 'es', browser: 'en-US' })).toBe('es')
    expect(detectLanguage({ urlLang: 'fr', stored: null, browser: 'es-MX' })).toBe('es')
    expect(detectLanguage({ urlLang: null, stored: 'xx', browser: 'de-DE' })).toBe('en')
    expect(detectLanguage({ urlLang: null, stored: null, browser: undefined })).toBe('en')
  })
})
