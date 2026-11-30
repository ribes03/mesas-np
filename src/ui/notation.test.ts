import { describe, expect, it } from 'vitest'
import { math, parseMath, parseRich, toPlainText } from './notation'

describe('parseMath', () => {
  it('sets single letters as variables and keeps O upright', () => {
    expect(parseMath('O(n + m)')).toEqual([
      { kind: 'text', value: 'O(' },
      { kind: 'variable', value: 'n' },
      { kind: 'text', value: ' + ' },
      { kind: 'variable', value: 'm' },
      { kind: 'text', value: ')' },
    ])
  })

  it('turns ^ into superscripts, with variables inside', () => {
    expect(parseMath('k^n')).toEqual([
      { kind: 'variable', value: 'k' },
      { kind: 'sup', tokens: [{ kind: 'variable', value: 'n' }] },
    ])
    expect(parseMath('1.22 × 10^19')).toEqual([
      { kind: 'text', value: '1.22 × 10' },
      { kind: 'sup', tokens: [{ kind: 'text', value: '19' }] },
    ])
    expect(parseMath('c · b^{n+1}')[3]).toEqual({
      kind: 'sup',
      tokens: [{ kind: 'variable', value: 'n' }, { kind: 'text', value: '+1' }],
    })
  })

  it('does not swallow trailing punctuation into the exponent', () => {
    expect(parseMath('10^19.')).toEqual([
      { kind: 'text', value: '10' },
      { kind: 'sup', tokens: [{ kind: 'text', value: '19' }] },
      { kind: 'text', value: '.' },
    ])
  })

  it('italicises complexity classes and leaves words upright', () => {
    expect(parseMath('P vs NP')).toEqual([
      { kind: 'variable', value: 'P' },
      { kind: 'text', value: ' vs ' },
      { kind: 'variable', value: 'NP' },
    ])
  })
})

describe('subscripts and Greek letters', () => {
  it('sets lowercase Greek letters in italic and _ as a subscript', () => {
    expect(parseMath('λ_2')).toEqual([
      { kind: 'variable', value: 'λ' },
      { kind: 'sub', tokens: [{ kind: 'text', value: '2' }] },
    ])
    expect(parseMath('λ_{max}')).toEqual([
      { kind: 'variable', value: 'λ' },
      { kind: 'sub', tokens: [{ kind: 'text', value: 'max' }] },
    ])
  })

  it('writes subscripts as Unicode in plain text', () => {
    expect(toPlainText('$λ_2$')).toBe('λ₂')
    expect(toPlainText('$λ_{max}$')).toBe('λₘₐₓ')
    expect(toPlainText('$λ_{min}$')).toBe('λₘᵢₙ')
    expect(toPlainText('$λ_{abc}$')).toBe('λabc')
    expect(toPlainText('$e^{−tL}$')).toBe('e^−tL')
  })
})

describe('parseRich', () => {
  it('splits prose, bold and math', () => {
    expect(parseRich('**Checking** costs $O(m)$.')).toEqual([
      { kind: 'bold', value: 'Checking' },
      { kind: 'prose', value: ' costs ' },
      { kind: 'math', value: 'O(m)' },
      { kind: 'prose', value: '.' },
    ])
  })
})

describe('toPlainText', () => {
  it('uses Unicode superscripts where possible', () => {
    expect(toPlainText('O(k^n)')).toBe('O(kⁿ)')
    expect(toPlainText('3^40 ≈ 1.22 × 10^19')).toBe('3⁴⁰ ≈ 1.22 × 10¹⁹')
    expect(toPlainText('$P$ vs $NP$ and **bold**')).toBe('P vs NP and bold')
    expect(toPlainText('10^-3')).toBe('10⁻³')
  })

  it('keeps a caret when no superscript character exists', () => {
    expect(toPlainText('b^x')).toBe('b^x')
  })

  it('wraps notations for rich text', () => {
    expect(math('O(m)')).toBe('$O(m)$')
  })
})
