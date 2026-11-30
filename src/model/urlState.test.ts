import { describe, expect, it } from 'vitest'
import { makeWedding } from './types'
import { DEFAULT_STATE, parseUrlState, serializeUrlState, type AppState } from './urlState'
import { generateWedding } from './generator'

describe('URL state', () => {
  it('uses defaults for an empty URL', () => {
    expect(parseUrlState('', '').state).toEqual(DEFAULT_STATE)
  })

  it('round trips a generated wedding', () => {
    const state: AppState = {
      ...DEFAULT_STATE,
      n: 40,
      k: 2,
      difficulty: 'impossible',
      structure: 'clustered',
      seed: 777,
      algorithm: 'propagation',
      heuristic: true,
      stepLimit: 1000,
      step: 25,
      lang: 'es',
    }
    const { search, hash } = serializeUrlState(state)
    expect(parseUrlState(search, hash).state).toEqual(state)
  })

  it('round trips an imported wedding through the fragment', () => {
    const importedWedding = makeWedding(['Ana', 'Ben', 'Bo'], [[0, 1], [1, 2]])
    const state: AppState = { ...DEFAULT_STATE, importedWedding }
    const { search, hash, weddingIncluded } = serializeUrlState(state)
    expect(weddingIncluded).toBe(true)
    expect(hash).toMatch(/^#wedding=/)
    expect(parseUrlState(search, hash).state.importedWedding).toEqual(importedWedding)
  })

  it('leaves out imported weddings longer than 2000 characters', () => {
    const big = generateWedding({ n: 60, averageDegree: 50, seed: 1 })
    const result = serializeUrlState({ ...DEFAULT_STATE, importedWedding: big })
    expect(result.weddingIncluded).toBe(false)
    expect(result.hash).toBe('')
  })

  it('keeps links without a structure exactly as before', () => {
    const { search } = serializeUrlState({ ...DEFAULT_STATE, n: 20, seed: 5 })
    expect(search).not.toContain('structure')
    expect(parseUrlState('?n=20&seed=5', '').state.structure).toBe('random')
    expect(parseUrlState('?structure=tree', '').state.structure).toBe('tree')
    expect(parseUrlState('?structure=nope', '').state.structure).toBe('random')
  })

  it('carries the spectral view and the hall colouring only when not default', () => {
    expect(serializeUrlState(DEFAULT_STATE).search).not.toMatch(/spectral|color/)
    const { search } = serializeUrlState({ ...DEFAULT_STATE, spectral: true, color: 'cut' })
    expect(search).toContain('spectral=1')
    expect(search).toContain('color=cut')
    expect(parseUrlState(search, '').state).toMatchObject({ spectral: true, color: 'cut' })
    expect(parseUrlState('?color=cut', '').state.spectral).toBe(true)
    expect(parseUrlState('?color=rainbow', '').state).toMatchObject({ spectral: false, color: 'tables' })
  })

  it('carries the heat source and time only with the heat colouring', () => {
    const state = { ...DEFAULT_STATE, spectral: true, color: 'heat' as const, heatSource: 4, heatTime: 12.34567 }
    const { search } = serializeUrlState(state)
    expect(search).toContain('heat=4')
    expect(search).toContain('heatTime=12.35')
    expect(parseUrlState(search, '').state).toMatchObject({ color: 'heat', heatSource: 4, heatTime: 12.35 })
    expect(serializeUrlState({ ...state, color: 'cut' }).search).not.toContain('heat')
    expect(parseUrlState('?color=heat&heat=999&heatTime=-1', '').state).toMatchObject({ heatSource: null, heatTime: 0 })
  })

  it('carries the step size dt only when it is not the default', () => {
    expect(serializeUrlState(DEFAULT_STATE).search).not.toContain('dt=')
    const { search } = serializeUrlState({ ...DEFAULT_STATE, stepSize: 1.5 })
    expect(search).toContain('dt=1.5')
    expect(parseUrlState(search, '').state.stepSize).toBe(1.5)
    expect(parseUrlState('?dt=0', '').state.stepSize).toBe(DEFAULT_STATE.stepSize)
    expect(parseUrlState('?dt=abc', '').state.stepSize).toBe(DEFAULT_STATE.stepSize)
  })

  it('ignores invalid values', () => {
    const { state } = parseUrlState('?n=999&k=7&difficulty=nope&seed=-1&step=x&lang=fr', '')
    expect(state.lang).toBeNull()
    expect(state.n).toBe(DEFAULT_STATE.n)
    expect(state.k).toBe(DEFAULT_STATE.k)
    expect(state.difficulty).toBe(DEFAULT_STATE.difficulty)
    expect(state.seed).toBe(DEFAULT_STATE.seed)
    expect(state.step).toBe(0)
  })

  it('caps the step limit and the step from a link', () => {
    const { state } = parseUrlState('?limit=999999999999&step=999999999999', '')
    expect(state.stepLimit).toBe(DEFAULT_STATE.stepLimit)
    expect(state.step).toBe(DEFAULT_STATE.stepLimit + 2)
  })

  it('warns about a malformed wedding fragment', () => {
    const { state, warnings } = parseUrlState('', '#wedding=%%%')
    expect(state.importedWedding).toBeNull()
    expect(warnings).toEqual([{ key: 'error.ignoredLinkWedding', params: { reasonKey: 'error.linkWedding' } }])
  })
})
