import { describe, expect, it } from 'vitest'
import { generateWedding } from '../model/generator'
import { parseUrlState } from '../model/urlState'
import { caseLink } from './caseLink'

const base = { seed: 7, structure: 'random' as const, k: 3, algorithmId: 'backtracking', heuristic: true, stepLimit: 5_000_000, lang: 'es' as const }

describe('caseLink', () => {
  it('links a hard wedding by its seed', () => {
    const link = caseLink({ ...base, n: 40, degree: 4.7 })!
    const { state } = parseUrlState(link, '')
    expect(state).toMatchObject({ n: 40, difficulty: 'hard', seed: 7, k: 3, algorithm: 'backtracking', heuristic: true, lang: 'es' })
  })

  it('carries a wedding of any other degree in the fragment', () => {
    const link = caseLink({ ...base, n: 30, degree: 3.25 })!
    const [search, hash] = link.split('#')
    const { state } = parseUrlState(search, `#${hash}`)
    expect(state.importedWedding?.feuds).toEqual(generateWedding({ n: 30, averageDegree: 3.25, seed: 7 }).feuds)
  })

  it('gives no link above the hall size', () => {
    expect(caseLink({ ...base, n: 61, degree: 4.7 })).toBeNull()
  })
})
