import type { ReactNode } from 'react'
import { useI18n } from '../i18n'
import { toPlainText } from './notation'
import { MathInline, RichText } from './RichText'

export interface AlgorithmOption {
  id: string
  /** Already translated. */
  name: string
  description: string
  supported: boolean
  usesHeuristic: boolean
  /** Whether the integration step dt applies (continuous methods). */
  usesStepSize: boolean
  /** May end "stuck": only a verified plan from it can be trusted. */
  oneSided: boolean
  /** Big-O notation, e.g. "O(n + m)", or the translated "no proven bound". */
  notation: string
  kind: 'polynomial' | 'exponential'
  /** One sentence: why this bound. */
  explanation: string
}

export interface WeddingSettings {
  n: number
  k: number
  difficulty: 'easy' | 'hard' | 'impossible'
  structure: 'random' | 'clustered' | 'tree'
  seed: number
  algorithm: string
  heuristic: boolean
  stepLimit: number
  /** Integration step dt of continuous methods. */
  stepSize: number
}

interface ControlsProps {
  settings: WeddingSettings
  /** Set when the wedding was imported; generator settings are then inactive. */
  importedLabel: string | null
  minGuests: number
  maxGuests: number
  maxStepLimit: number
  /** Allowed range for dt. */
  stepSizeRange: { min: number; max: number }
  /** How the bounds change after the guest count changed, if it just did. */
  guestsNote: string | null
  tableChoices: number[]
  algorithms: AlgorithmOption[]
  playing: boolean
  busy: boolean
  atEnd: boolean
  canStepBack: boolean
  speed: number
  /** Events per second, or Infinity for "max". */
  rate: number
  manualMode: boolean
  onChange: (patch: Partial<WeddingSettings>) => void
  onNewWedding: () => void
  onPlay: () => void
  onPause: () => void
  onStep: () => void
  onStepBack: () => void
  onReset: () => void
  onSolve: () => void
  onSpeed: (speed: number) => void
  onManualMode: (on: boolean) => void
  children?: ReactNode
}

const DIFFICULTIES = ['easy', 'hard', 'impossible'] as const
const STRUCTURES = ['random', 'clustered', 'tree'] as const

export function Controls(props: ControlsProps) {
  const { t, formatNumber } = useI18n()
  const { settings, importedLabel, algorithms, playing, busy, manualMode, onChange } = props
  const current = algorithms.find((a) => a.id === settings.algorithm)
  const locked = busy || manualMode

  return (
    <aside className="panel controls" aria-label={t('controls.label')}>
      <section className="controls__wedding">
        <h2>{t('controls.wedding')}</h2>
        {importedLabel && (
          <p className="note">
            <RichText text={t('controls.imported', { label: importedLabel })} />
          </p>
        )}
        <label className="field">
          <span>
            <span>
              <RichText text={t('controls.guests')} />
            </span>{' '}
            <output>{settings.n}</output>
          </span>
          <input
            type="range"
            min={props.minGuests}
            max={props.maxGuests}
            value={settings.n}
            disabled={busy}
            onChange={(e) => onChange({ n: Number(e.target.value) })}
          />
          {props.guestsNote && (
            <span className="growth-note" role="status">
              <RichText text={props.guestsNote} />
            </span>
          )}
        </label>
        <div className="field">
          <span>
            <span>
              <RichText text={t('controls.tables')} />
            </span>
          </span>
          <div className="segmented" role="radiogroup" aria-label={toPlainText(t('controls.tables'))}>
            {props.tableChoices.map((k) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={settings.k === k}
                className={settings.k === k ? 'active' : ''}
                disabled={busy}
                onClick={() => onChange({ k })}
              >
                {k}
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <span>{t('controls.difficulty')}</span>
          <div className="segmented" role="radiogroup" aria-label={t('controls.difficulty')}>
            {DIFFICULTIES.map((d) => (
              <button
                key={d}
                type="button"
                role="radio"
                aria-checked={!importedLabel && settings.difficulty === d}
                className={!importedLabel && settings.difficulty === d ? 'active' : ''}
                disabled={busy}
                onClick={() => onChange({ difficulty: d })}
              >
                {t(`difficulty.${d}`)}
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <span>{t('controls.structure')}</span>
          <div className="segmented" role="radiogroup" aria-label={t('controls.structure')}>
            {STRUCTURES.map((structure) => (
              <button
                key={structure}
                type="button"
                role="radio"
                aria-checked={!importedLabel && settings.structure === structure}
                className={!importedLabel && settings.structure === structure ? 'active' : ''}
                disabled={busy}
                onClick={() => onChange({ structure })}
              >
                {t(`structure.${structure}`)}
              </button>
            ))}
          </div>
        </div>
        <div className="field field--row">
          <label>
            <span>{t('controls.seed')}</span>
            <input
              type="number"
              min={0}
              value={settings.seed}
              disabled={busy}
              onChange={(e) => {
                const seed = Number(e.target.value)
                if (Number.isInteger(seed) && seed >= 0 && seed < 2 ** 32) onChange({ seed })
              }}
            />
          </label>
          <button type="button" onClick={props.onNewWedding} disabled={busy}>
            {t('controls.newWedding')}
          </button>
        </div>
      </section>

      <section className="controls__playback">
        <h2>{t('controls.playback')}</h2>
        <div className="buttons">
          {playing ? (
            <button type="button" className="primary" onClick={props.onPause}>
              {t('controls.pause')}
            </button>
          ) : (
            <button type="button" className="primary" onClick={props.onPlay} disabled={props.atEnd || locked}>
              {t('controls.play')}
            </button>
          )}
          <button type="button" onClick={props.onStepBack} disabled={!props.canStepBack || locked}>
            {t('controls.stepBack')}
          </button>
          <button type="button" onClick={props.onStep} disabled={props.atEnd || locked}>
            {t('controls.step')}
          </button>
          <button type="button" onClick={props.onReset} disabled={manualMode}>
            {t('controls.reset')}
          </button>
        </div>
        <label className="field">
          <span>
            {t('controls.speed')}{' '}
            <output>
              {props.rate === Infinity
                ? t('controls.speedMax')
                : t('controls.speedValue', { rate: formatNumber(props.rate) })}
            </output>
          </span>
          <input
            type="range"
            min={0}
            max={100}
            value={props.speed}
            onChange={(e) => props.onSpeed(Number(e.target.value))}
          />
        </label>
        <button type="button" className="wide" onClick={props.onSolve} disabled={props.atEnd || locked}>
          {t('controls.solve')}
        </button>
      </section>

      <section className="controls__method">
        <h2>{t('controls.method')}</h2>
        <label className="field">
          <span className="visually-hidden">{t('controls.method')}</span>
          <select
            value={settings.algorithm}
            disabled={locked}
            onChange={(e) => onChange({ algorithm: e.target.value })}
          >
            {algorithms.map((a) => (
              <option key={a.id} value={a.id} disabled={!a.supported}>
                {a.name} · {toPlainText(a.notation)}
                {a.supported ? '' : ` ${t('controls.notForTables', { k: settings.k })}`}
              </option>
            ))}
          </select>
        </label>
        {current && (
          <div className="method-info">
            <p className="complexity">
              {current.notation.startsWith('O(') ? <MathInline tex={current.notation} /> : current.notation}
              <span className={`badge badge--${current.kind}`}>
                {t(current.kind === 'polynomial' ? 'bigO.polynomial' : 'bigO.exponential')}
              </span>
            </p>
            <p className="note">
              <RichText text={current.explanation} />
            </p>
            <p className="note">{current.description}</p>
            {current.oneSided && (
              <p className="note note--warning">
                <RichText text={t('flow.trustOnlyFound')} />
              </p>
            )}
          </div>
        )}
        <label className="check">
          <input
            type="checkbox"
            checked={settings.heuristic}
            disabled={locked || !current?.usesHeuristic}
            onChange={(e) => onChange({ heuristic: e.target.checked })}
          />
          <span>{t('controls.heuristic')}</span>
        </label>
        {current?.usesStepSize && (
          <label className="field field--inline">
            <span>
              <RichText text={t('controls.stepSize')} />
            </span>
            <input
              type="number"
              min={props.stepSizeRange.min}
              max={props.stepSizeRange.max}
              step={0.05}
              value={settings.stepSize}
              disabled={locked}
              aria-label={t('controls.stepSizeLabel')}
              onChange={(e) => {
                const stepSize = Number(e.target.value)
                if (
                  Number.isFinite(stepSize) &&
                  stepSize >= props.stepSizeRange.min &&
                  stepSize <= props.stepSizeRange.max
                ) {
                  onChange({ stepSize })
                }
              }}
            />
          </label>
        )}
        <label className="field field--inline">
          <span>{t('controls.stepLimit')}</span>
          <input
            type="number"
            min={1}
            max={props.maxStepLimit}
            step={100000}
            value={settings.stepLimit}
            disabled={locked}
            onChange={(e) => {
              const stepLimit = Number(e.target.value)
              if (Number.isInteger(stepLimit) && stepLimit >= 1 && stepLimit <= props.maxStepLimit) {
                onChange({ stepLimit })
              }
            }}
          />
        </label>
      </section>

      <section className="controls__manual">
        <h2>{t('controls.manualMode')}</h2>
        <label className="check">
          <input type="checkbox" checked={manualMode} onChange={(e) => props.onManualMode(e.target.checked)} />
          <span>{t('controls.manualModeHint')}</span>
        </label>
      </section>
      {props.children}
    </aside>
  )
}
