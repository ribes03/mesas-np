import { useEffect, useMemo, useRef, useState } from 'react'
import type { ExperimentRequest, ExperimentResponse } from '../experiment/messages'
import {
  DEFAULT_EXPERIMENT,
  experimentCsv,
  medians,
  medianSetup,
  MIN_EXPERIMENT_N,
  type ExperimentConfig,
  type ExperimentRow,
  type ExperimentSeries,
} from '../experiment/runExperiment'
import { fitGrowth, MIN_FIT_SIZES } from '../experiment/fit'
import { useI18n } from '../i18n'
import { math } from './notation'
import { RichText } from './RichText'
import { STRUCTURES, type Structure } from '../model/generator'
import { downloadText } from './download'
import { ExperimentChart, type ChartSeries } from './ExperimentChart'

export interface SeriesOption extends ExperimentSeries {
  label: string
  defaultOn: boolean
  /** Big-O notation shown in the legend. */
  notation: string
  /** Polynomial series get a linear fit, exponential ones an exponential fit. */
  kind: 'polynomial' | 'exponential'
}

interface ExperimentProps {
  seriesOptions: SeriesOption[]
  maxGuests: number
  maxStepLimit: number
  version: string
}

/** Series inks: distinct from the green ruling of the chart paper. */
const SERIES_COLORS = [
  'var(--table-2)',
  'var(--signal)',
  'var(--table-4)',
  'var(--ochre)',
  'var(--ink)',
  'var(--table-6)',
]

type Status = 'idle' | 'running' | 'finished' | 'cancelled' | 'failed'

/** 3 significant digits, switching to scientific notation for tiny or huge values. */
function formatCoefficient(c: number, formatNumber: (value: number, fractionDigits?: number) => string): string {
  if (c >= 0.01 && c < 1e6) {
    const digits = Math.max(0, 2 - Math.floor(Math.log10(c)))
    return formatNumber(+c.toPrecision(3), digits)
  }
  return c.toExponential(2)
}

const keyOf = (s: ExperimentSeries) => `${s.algorithmId}@${s.k}`

/** Runs many hard weddings per size in a Web Worker and charts the median number of steps. */
export function Experiment({ seriesOptions, maxGuests, maxStepLimit, version }: ExperimentProps) {
  const { t, formatNumber } = useI18n()
  const [maxN, setMaxN] = useState(DEFAULT_EXPERIMENT.maxN)
  const [samples, setSamples] = useState(DEFAULT_EXPERIMENT.samples)
  const [baseSeed, setBaseSeed] = useState(DEFAULT_EXPERIMENT.baseSeed)
  const [heuristic, setHeuristic] = useState(DEFAULT_EXPERIMENT.heuristic)
  const [stepLimit, setStepLimit] = useState(DEFAULT_EXPERIMENT.stepLimit)
  const [structure, setStructure] = useState<Structure>(DEFAULT_EXPERIMENT.structure)
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(seriesOptions.filter((s) => s.defaultOn).map(keyOf)),
  )
  const [scale, setScale] = useState<'linear' | 'log'>('log')
  const [status, setStatus] = useState<Status>('idle')
  const [error, setError] = useState<string | null>(null) // raw reason; translated when shown
  const [progress, setProgress] = useState({ done: 0, total: 0 })
  const [rows, setRows] = useState<ExperimentRow[]>([])
  const [config, setConfig] = useState<ExperimentConfig | null>(null)
  const worker = useRef<Worker | null>(null)

  useEffect(() => () => worker.current?.terminate(), [])

  const start = () => {
    worker.current?.terminate()
    const next: ExperimentConfig = {
      ...DEFAULT_EXPERIMENT,
      maxN,
      samples,
      baseSeed,
      heuristic,
      stepLimit,
      structure,
      series: seriesOptions.filter((s) => selected.has(keyOf(s))).map(({ algorithmId, k }) => ({ algorithmId, k })),
    }
    const w = new Worker(new URL('../experiment/experiment.worker.ts', import.meta.url), { type: 'module' })
    worker.current = w
    setConfig(next)
    setRows([])
    setError(null)
    setProgress({ done: 0, total: 0 })
    setStatus('running')
    w.onmessage = (event: MessageEvent<ExperimentResponse>) => {
      const message = event.data
      if (message.type === 'rows') {
        setRows((previous) => previous.concat(message.rows))
        setProgress({ done: message.done, total: message.total })
      } else if (message.type === 'finished') {
        setStatus('finished')
        w.terminate()
      } else {
        setError(message.message)
        setStatus('failed')
        w.terminate()
      }
    }
    w.onerror = (event) => {
      setError(event.message || '?')
      setStatus('failed')
    }
    w.postMessage({ type: 'start', config: next } satisfies ExperimentRequest)
  }

  const cancel = () => {
    worker.current?.terminate()
    worker.current = null
    setStatus('cancelled')
  }

  const chartSeries: ChartSeries[] = useMemo(() => {
    if (!config) return []
    const points = medians(rows, config.series.length)
    return config.series.map((s, i) => {
      const option = seriesOptions.find((o) => keyOf(o) === keyOf(s))
      // Sizes whose median hit the step limit are left out of the fit (see fitGrowth).
      const growth = fitGrowth(points[i], option?.kind ?? 'exponential')
      let fit: ChartSeries['fit'] = null
      let fitText: string
      if (growth.status === 'tooFewSizes') {
        fitText = t('experiment.noFit', { sizes: growth.sizes, min: MIN_FIT_SIZES })
      } else {
        const formula =
          growth.kind === 'linear'
            ? t('experiment.fitLinear', { a: formatNumber(growth.a, 2) })
            : t('experiment.fitExponential', {
                c: formatCoefficient(growth.c, formatNumber),
                b: formatNumber(growth.b, 2),
              })
        fitText = t('experiment.fitScope', { fit: formula, sizes: growth.sizes, maxN: growth.maxN })
        const g = growth
        fit = { at: g.kind === 'linear' ? (x) => g.a * x : (x) => g.c * g.b ** x, maxN: g.maxN }
      }
      return {
        label: `${option?.label ?? keyOf(s)} · ${option?.notation.startsWith('O(') ? math(option.notation) : (option?.notation ?? '')}`,
        color: SERIES_COLORS[i % SERIES_COLORS.length],
        points: points[i].map((p) => ({ x: p.n, y: p.median, limited: p.limited, runs: p.runs, capped: p.capped })),
        fit,
        fitText,
      }
    })
  }, [rows, config, seriesOptions, t, formatNumber])

  // One-off setup work (e.g. the eigendecomposition of spectral ordering), counted apart from steps.
  const setupLines: string[] = useMemo(() => {
    if (!config) return []
    const setups = medianSetup(rows, config.series.length)
    return config.series.flatMap((s, i) => {
      if (!(setups[i] > 0)) return []
      const option = seriesOptions.find((o) => keyOf(o) === keyOf(s))
      return [t('experiment.setup', { series: option?.label ?? keyOf(s), rotations: formatNumber(setups[i]) })]
    })
  }, [rows, config, seriesOptions, t, formatNumber])

  const running = status === 'running'
  const percent = progress.total ? Math.round((100 * progress.done) / progress.total) : 0
  const anyCapped = chartSeries.some((s) => s.points.some((p) => p.capped))

  return (
    <section className="panel experiment" aria-label={t('experiment.title')}>
      <div className="experiment__head">
        <h2>{t('experiment.title')}</h2>
        <p className="note">
          <RichText text={t('experiment.intro', { first: MIN_EXPERIMENT_N, second: MIN_EXPERIMENT_N + 2 })} />
        </p>
      </div>
      <div className="experiment__body">
        <div className="experiment__settings">
          <label className="field">
            <span>
              <span>
                <RichText text={t('experiment.upTo')} />
              </span>{' '}
              <output>{maxN}</output>
            </span>
            <input
              type="range"
              min={MIN_EXPERIMENT_N + 4}
              max={maxGuests}
              step={2}
              value={maxN}
              disabled={running}
              onChange={(e) => setMaxN(Number(e.target.value))}
            />
          </label>
          <div className="field field--row">
            <label>
              <span>{t('experiment.samples')}</span>
              <input
                type="number"
                min={1}
                max={100}
                value={samples}
                disabled={running}
                onChange={(e) => {
                  const v = Number(e.target.value)
                  if (Number.isInteger(v) && v >= 1 && v <= 100) setSamples(v)
                }}
              />
            </label>
            <label>
              <span>{t('experiment.firstSeed')}</span>
              <input
                type="number"
                min={0}
                value={baseSeed}
                disabled={running}
                onChange={(e) => {
                  const v = Number(e.target.value)
                  if (Number.isInteger(v) && v >= 0 && v < 2 ** 32 - 100) setBaseSeed(v)
                }}
              />
            </label>
          </div>
          <label className="field">
            <span>{t('experiment.stepLimit')}</span>
            <input
              type="number"
              min={1}
              max={maxStepLimit}
              step={100000}
              value={stepLimit}
              disabled={running}
              onChange={(e) => {
                const v = Number(e.target.value)
                if (Number.isInteger(v) && v >= 1 && v <= maxStepLimit) setStepLimit(v)
              }}
            />
          </label>
          <label className="field">
            <span>{t('experiment.structure')}</span>
            <select value={structure} disabled={running} onChange={(e) => setStructure(e.target.value as Structure)}>
              {STRUCTURES.map((value) => (
                <option key={value} value={value}>
                  {t(`structure.${value}`)}
                </option>
              ))}
            </select>
          </label>
          <fieldset className="series-picker" disabled={running}>
            <legend>{t('experiment.methods')}</legend>
            {seriesOptions.map((s) => (
              <label key={keyOf(s)} className="check">
                <input
                  type="checkbox"
                  checked={selected.has(keyOf(s))}
                  onChange={(e) => {
                    const next = new Set(selected)
                    if (e.target.checked) next.add(keyOf(s))
                    else next.delete(keyOf(s))
                    setSelected(next)
                  }}
                />
                <span>{s.label}</span>
              </label>
            ))}
            <label className="check">
              <input type="checkbox" checked={heuristic} onChange={(e) => setHeuristic(e.target.checked)} />
              <span>{t('experiment.heuristic')}</span>
            </label>
          </fieldset>
          <div className="buttons">
            {running ? (
              <button type="button" onClick={cancel}>
                {t('experiment.cancel')}
              </button>
            ) : (
              <button type="button" className="primary" onClick={start} disabled={selected.size === 0}>
                {t('experiment.run')}
              </button>
            )}
            <button
              type="button"
              disabled={!config || rows.length === 0 || running}
              onClick={() =>
                config && downloadText('experiment.csv', experimentCsv(rows, config, version), 'text/csv')
              }
            >
              {t('experiment.exportCsv')}
            </button>
          </div>
          {status !== 'idle' && (
            <div className="progress" role="status">
              <progress value={progress.done} max={progress.total || 1} />
              <span>
                {status === 'running' &&
                  t('experiment.running', {
                    done: formatNumber(progress.done),
                    total: progress.total ? formatNumber(progress.total) : '?',
                    percent,
                  })}
                {status === 'finished' && t('experiment.finished', { done: formatNumber(progress.done) })}
                {status === 'cancelled' && t('experiment.cancelled', { done: formatNumber(progress.done) })}
                {status === 'failed' && t('experiment.failed')}
              </span>
            </div>
          )}
          {error && (
            <p className="error" role="alert">
              {t('experiment.workerFailed', { reason: error })}
            </p>
          )}
        </div>
        <div className="experiment__chart">
          <div className="experiment__toolbar">
            <div className="segmented" role="radiogroup" aria-label={t('experiment.scale')}>
              {(['linear', 'log'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-checked={scale === s}
                  className={scale === s ? 'active' : ''}
                  onClick={() => setScale(s)}
                >
                  {t(s === 'linear' ? 'experiment.linear' : 'experiment.logarithmic')}
                </button>
              ))}
            </div>
            <ul className="legend">
              {chartSeries.map((s) => (
                <li key={s.label}>
                  <span className="legend__swatch" style={{ background: s.color }} />
                  <span>
                    <RichText text={s.label} />
                  </span>
                </li>
              ))}
            </ul>
          </div>
          {config ? (
            <ExperimentChart series={chartSeries} xMin={MIN_EXPERIMENT_N} xMax={config.maxN} scale={scale} />
          ) : (
            <p className="chart-placeholder">{t('experiment.placeholder')}</p>
          )}
          {chartSeries.length > 0 && rows.length > 0 && (
            <>
              <ul className="fits">
                {chartSeries.map((s) => (
                  <li key={s.label}>
                    <span
                      className={s.fit ? 'legend__swatch legend__swatch--dashed' : 'legend__swatch legend__swatch--none'}
                      style={{ borderColor: s.color }}
                    />
                    <span>
                      <RichText text={`${s.label}: ${s.fitText}`} />
                    </span>
                  </li>
                ))}
              </ul>
              <p className="note">{t('experiment.fitNote')}</p>
              {setupLines.length > 0 && (
                <ul className="fits fits--setup">
                  {setupLines.map((line) => (
                    <li key={line}>
                      <RichText text={line} />
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
          {anyCapped && (
            <p className="note">{t('experiment.hollow')}</p>
          )}
        </div>
      </div>
    </section>
  )
}
