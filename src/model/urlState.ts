import { DEFAULT_STEP_LIMIT } from '../algorithms/events'
import { DEFAULT_STEP_SIZE, MAX_STEP_SIZE, MIN_STEP_SIZE } from '../algorithms/gradientFlow'
import { isLanguage, type Language } from '../i18n/languages'
import { LocalizedError } from './errors'
import { decodeWeddingCompact, encodeWeddingCompact } from './format'
import { DIFFICULTIES, STRUCTURES, type Difficulty, type Structure } from './generator'
import type { Wedding } from './types'

export const MIN_GUESTS = 4
export const MAX_GUESTS = 60
export const TABLE_CHOICES = [2, 3, 4]
/** Longest wedding fragment that is put into a shared link. */
export const MAX_FRAGMENT_LENGTH = 2000
/** Highest step limit accepted from a link (20 times the default). */
export const MAX_STEP_LIMIT = 100_000_000

/** Everything needed to reproduce what is on screen. */
export interface AppState {
  n: number
  k: number
  difficulty: Difficulty
  /** How feuds are laid out; `random` (the default) is never written to the link. */
  structure: Structure
  seed: number
  algorithm: string
  heuristic: boolean
  stepLimit: number
  /** Integration step dt of continuous methods; only written to the link when not the default. */
  stepSize: number
  /** Position in the event log (number of events applied). */
  step: number
  /** Present when the wedding was imported from a file instead of generated from a seed. */
  importedWedding: Wedding | null
  /** UI language from the link, if any. */
  lang: Language | null
  /** Spectral view panel open. */
  spectral: boolean
  /** What the hall colours guests by (spectral view). */
  color: HallColor
  /** Heat diffusion: guest holding the unit of heat at t = 0 (index from 0), or null. */
  heatSource: number | null
  /** Heat diffusion: the time t shown. */
  heatTime: number
}

export type HallColor = 'tables' | 'cut' | 'heat'
export const HALL_COLORS: HallColor[] = ['tables', 'cut', 'heat']

/** Something in the link that was ignored, as a translation key and parameters. */
export interface UrlWarning {
  key: string
  params: Record<string, string | number>
}

export const DEFAULT_STATE: AppState = {
  n: 12,
  k: 3,
  difficulty: 'hard',
  structure: 'random',
  seed: 1,
  algorithm: 'backtracking',
  heuristic: false,
  stepLimit: DEFAULT_STEP_LIMIT,
  stepSize: DEFAULT_STEP_SIZE,
  step: 0,
  importedWedding: null,
  lang: null,
  spectral: false,
  color: 'tables',
  heatSource: null,
  heatTime: 0,
}

function readInt(params: URLSearchParams, key: string, min: number, max: number): number | undefined {
  const raw = params.get(key)
  if (raw === null || !/^\d+$/.test(raw)) return undefined
  const value = Number(raw)
  return value >= min && value <= max ? value : undefined
}

/**
 * Reads the state from a query string (`?n=..&k=..`) and fragment (`#wedding=..`).
 * Missing or invalid values fall back to the defaults. `warnings` lists anything ignored.
 */
export function parseUrlState(search: string, hash: string): { state: AppState; warnings: UrlWarning[] } {
  const params = new URLSearchParams(search)
  const warnings: UrlWarning[] = []
  const state: AppState = { ...DEFAULT_STATE }

  state.n = readInt(params, 'n', MIN_GUESTS, MAX_GUESTS) ?? state.n
  const k = readInt(params, 'k', 1, 10)
  if (k !== undefined && TABLE_CHOICES.includes(k)) state.k = k
  const difficulty = params.get('difficulty')
  if (difficulty && (DIFFICULTIES as string[]).includes(difficulty)) {
    state.difficulty = difficulty as Difficulty
  }
  const structure = params.get('structure')
  if (structure && (STRUCTURES as string[]).includes(structure)) state.structure = structure as Structure
  state.seed = readInt(params, 'seed', 0, 2 ** 32 - 1) ?? state.seed
  state.algorithm = params.get('algorithm') ?? state.algorithm
  state.heuristic = params.get('heuristic') === '1' || params.get('heuristic') === 'true'
  state.stepLimit = readInt(params, 'limit', 1, MAX_STEP_LIMIT) ?? state.stepLimit
  const dt = Number(params.get('dt'))
  if (params.has('dt') && Number.isFinite(dt) && dt >= MIN_STEP_SIZE && dt <= MAX_STEP_SIZE) state.stepSize = dt
  // A run never has more than stepLimit + 2 events (the limit, a conflict and done).
  state.step = Math.min(readInt(params, 'step', 0, Number.MAX_SAFE_INTEGER) ?? 0, state.stepLimit + 2)

  const lang = params.get('lang')
  state.lang = isLanguage(lang) ? lang : null
  const color = params.get('color')
  if (color && (HALL_COLORS as string[]).includes(color)) state.color = color as HallColor
  // A colouring other than tables only exists inside the spectral view, so it opens it.
  state.spectral = params.get('spectral') === '1' || state.color !== 'tables'
  state.heatSource = readInt(params, 'heat', 0, MAX_GUESTS - 1) ?? null
  const heatTime = Number(params.get('heatTime'))
  state.heatTime = Number.isFinite(heatTime) && heatTime > 0 && heatTime <= 1e6 ? heatTime : 0

  const fragment = new URLSearchParams(hash.replace(/^#/, ''))
  const encoded = fragment.get('wedding')
  if (encoded) {
    try {
      state.importedWedding = decodeWeddingCompact(encoded)
    } catch (error) {
      const reason = error instanceof LocalizedError ? { key: error.key, params: error.params } : null
      warnings.push({ key: 'error.ignoredLinkWedding', params: reason ? { reasonKey: reason.key, ...reason.params } : {} })
    }
  }
  return { state, warnings }
}

export interface SerializedUrl {
  search: string
  hash: string
  /** False when an imported wedding is too large for the link; share the file instead. */
  weddingIncluded: boolean
}

/** Builds the query string and fragment for a state. `step` is only written when > 0. */
export function serializeUrlState(state: AppState): SerializedUrl {
  const params = new URLSearchParams()
  if (!state.importedWedding) {
    params.set('n', String(state.n))
    params.set('difficulty', state.difficulty)
    if (state.structure !== 'random') params.set('structure', state.structure)
    params.set('seed', String(state.seed))
  }
  params.set('k', String(state.k))
  params.set('algorithm', state.algorithm)
  params.set('heuristic', state.heuristic ? '1' : '0')
  if (state.stepLimit !== DEFAULT_STEP_LIMIT) params.set('limit', String(state.stepLimit))
  if (state.stepSize !== DEFAULT_STEP_SIZE) params.set('dt', String(state.stepSize))
  if (state.step > 0) params.set('step', String(state.step))
  if (state.lang) params.set('lang', state.lang)
  if (state.spectral) params.set('spectral', '1')
  if (state.spectral && state.color !== 'tables') params.set('color', state.color)
  if (state.spectral && state.color === 'heat' && state.heatSource !== null) {
    params.set('heat', String(state.heatSource))
    if (state.heatTime > 0) params.set('heatTime', String(Number(state.heatTime.toPrecision(4))))
  }

  let hash = ''
  let weddingIncluded = true
  if (state.importedWedding) {
    const encoded = encodeWeddingCompact(state.importedWedding)
    if (encoded.length <= MAX_FRAGMENT_LENGTH) hash = `#wedding=${encoded}`
    else weddingIncluded = false
  }
  return { search: `?${params.toString()}`, hash, weddingIncluded }
}
