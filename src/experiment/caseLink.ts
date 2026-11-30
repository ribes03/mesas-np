import { DIFFICULTIES, DIFFICULTY_DEGREE, generateWedding, type Structure } from '../model/generator'
import type { Language } from '../i18n/languages'
import { DEFAULT_STATE, MAX_GUESTS, serializeUrlState } from '../model/urlState'

export interface CaseParams {
  n: number
  seed: number
  degree: number
  structure: Structure
  k: number
  algorithmId: string
  heuristic: boolean
  stepLimit: number
  lang: Language | null
}

/**
 * The query string (and fragment) that opens one Experiment wedding in the hall, or null when it
 * is larger than the hall. A difficulty degree is linked by seed; any other degree carries the
 * wedding itself in the fragment (null if it does not fit there).
 */
export function caseLink(p: CaseParams): string | null {
  if (p.n > MAX_GUESTS) return null
  const difficulty = DIFFICULTIES.find((d) => DIFFICULTY_DEGREE[d] === p.degree)
  const base = {
    ...DEFAULT_STATE,
    n: p.n,
    k: p.k,
    seed: p.seed,
    structure: p.structure,
    algorithm: p.algorithmId,
    heuristic: p.heuristic,
    stepLimit: p.stepLimit,
    lang: p.lang,
  }
  if (difficulty) return serializeUrlState({ ...base, difficulty }).search
  const url = serializeUrlState({
    ...base,
    importedWedding: generateWedding({ n: p.n, averageDegree: p.degree, seed: p.seed, structure: p.structure }),
  })
  return url.weddingIncluded ? `${url.search}${url.hash}` : null
}
