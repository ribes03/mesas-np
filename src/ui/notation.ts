/**
 * Mathematical notation in plain strings, rendered the way a typeset paper would.
 *
 * Inside a math run, single Latin letters and lowercase Greek letters are variables (set in
 * italic), `^x` or `^{...}` is a superscript, `_x` or `_{...}` a subscript, and everything else
 * (digits, operators, "O", words) stays upright.
 * In translated texts, math runs are delimited with `$...$`, as in LaTeX.
 */

export type MathToken =
  | { kind: 'text'; value: string }
  | { kind: 'variable'; value: string }
  | { kind: 'sup'; tokens: MathToken[] }
  | { kind: 'sub'; tokens: MathToken[] }

/** Letters that stay upright even when alone: the "O" of Big-O. */
const UPRIGHT = new Set(['O'])

function readSuperscript(source: string, start: number): { body: string; end: number } {
  if (source[start] === '{') {
    const close = source.indexOf('}', start)
    const end = close === -1 ? source.length : close
    return { body: source.slice(start + 1, end), end: close === -1 ? end : end + 1 }
  }
  const match = /^[-−]?[0-9A-Za-z.,]+/.exec(source.slice(start))
  // A trailing separator is punctuation, not part of the exponent ("10^19." ends at 19).
  const body = match ? match[0].replace(/[.,]+$/, '') : ''
  return { body, end: start + body.length }
}

/** Splits a math run into upright text, italic variables and superscripts. */
export function parseMath(source: string): MathToken[] {
  const tokens: MathToken[] = []
  let text = ''
  const flush = () => {
    if (text) tokens.push({ kind: 'text', value: text })
    text = ''
  }
  let i = 0
  while (i < source.length) {
    const char = source[i]
    if (char === '^' || char === '_') {
      const { body, end } = readSuperscript(source, i + 1)
      if (body) {
        flush()
        tokens.push({ kind: char === '^' ? 'sup' : 'sub', tokens: parseMath(body) })
        i = end
        continue
      }
    }
    if (/[α-ω]/.test(char)) {
      flush()
      tokens.push({ kind: 'variable', value: char })
      i++
      continue
    }
    if (/[A-Za-z]/.test(char)) {
      const word = /^[A-Za-z]+/.exec(source.slice(i))![0]
      if (word.length === 1 && !UPRIGHT.has(word)) {
        flush()
        tokens.push({ kind: 'variable', value: word })
      } else if (/^[A-Z]{1,3}$/.test(word) && word !== 'O') {
        // Class names such as P and NP are italic in complexity theory.
        flush()
        tokens.push({ kind: 'variable', value: word })
      } else {
        text += word
      }
      i += word.length
      continue
    }
    text += char
    i++
  }
  flush()
  return tokens
}

/** A run of rich text: plain prose, bold (`**…**`) or math (`$…$`). */
export type RichSegment = { kind: 'prose' | 'bold' | 'math'; value: string }

export function parseRich(source: string): RichSegment[] {
  const segments: RichSegment[] = []
  const pattern = /\*\*(.+?)\*\*|\$(.+?)\$/g
  let last = 0
  for (const match of source.matchAll(pattern)) {
    if (match.index > last) segments.push({ kind: 'prose', value: source.slice(last, match.index) })
    segments.push(match[1] !== undefined ? { kind: 'bold', value: match[1] } : { kind: 'math', value: match[2] })
    last = match.index + match[0].length
  }
  if (last < source.length) segments.push({ kind: 'prose', value: source.slice(last) })
  return segments
}

const SUPERSCRIPT_CHARS: Record<string, string> = {
  '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹',
  '-': '⁻', '−': '⁻', '+': '⁺', n: 'ⁿ', i: 'ⁱ', k: 'ᵏ', m: 'ᵐ',
}

const SUBSCRIPT_CHARS: Record<string, string> = {
  '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉',
  '-': '₋', '−': '₋', '+': '₊', a: 'ₐ', e: 'ₑ', i: 'ᵢ', j: 'ⱼ', k: 'ₖ', m: 'ₘ', n: 'ₙ', o: 'ₒ', t: 'ₜ', x: 'ₓ',
}

/**
 * The same notation as plain Unicode, for places that cannot hold markup (select options,
 * tooltips, aria-labels, the tab title): "O(k^n)" → "O(kⁿ)", "$P$ vs $NP$" → "P vs NP".
 */
export function toPlainText(source: string): string {
  const withoutMarks = source.replace(/\*\*(.+?)\*\*/g, '$1').replace(/\$(.+?)\$/g, '$1')
  let out = ''
  let i = 0
  while (i < withoutMarks.length) {
    const mark = withoutMarks[i]
    if (mark === '^' || mark === '_') {
      const chars = mark === '^' ? SUPERSCRIPT_CHARS : SUBSCRIPT_CHARS
      const { body, end } = readSuperscript(withoutMarks, i + 1)
      if (body && [...body].every((c) => c in chars)) {
        out += [...body].map((c) => chars[c]).join('')
        i = end
        continue
      }
      if (body) {
        // No Unicode form: a subscript word is simply appended (λ_{max} → λmax).
        out += mark === '^' ? `^${body}` : body
        i = end
        continue
      }
    }
    out += withoutMarks[i]
    i++
  }
  return out
}

/** Wraps a notation so that rich text renders it as math: "O(n + m)" → "$O(n + m)$". */
export function math(notation: string): string {
  return `$${notation}$`
}
