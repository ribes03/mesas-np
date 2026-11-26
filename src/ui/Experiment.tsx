import { useEffect, useMemo, useRef, useState } from 'react'
import type { ExperimentRequest, ExperimentResponse } from '../experiment/messages'
import {
  DEFAULT_EXPERIMENT,
  experimentCsv,
  medians,
  MIN_EXPERIMENT_N,
  type ExperimentConfig,
  type ExperimentRow,
  type ExperimentSeries,
} from '../experiment/runExperiment'
import { exponentialFit, linearFit } from '../experiment/fit'
import { useI18n } from '../i18n'
import { math } from './notation'
import { RichText } from './RichText'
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
const SERIES_COLORS = ['#2b5fb4', '#c8402a', '#8a4f9e', '#9a6a12', '#16181b', '#4f6d7a']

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
      // Medians capped by the step limit are lower bounds, so they are left out of the fit.
      const fitPoints = points[i].filter((p) => p.limited * 2 < p.runs).map((p) => ({ x: p.n, y: p.median }))
      let fit: ChartSeries['fit'] = null
      if (fitPoints.length >= 2 && option?.kind === 'polynomial') {
        const a = linearFit(fitPoints)
        if (Number.isFinite(a)) fit = { text: t('experiment.fitLinear', { a: formatNumber(a, 2) }), at: (x) => a * x }
      } else if (fitPoints.length >= 2 && option?.kind === 'exponential') {
        const { c, b } = exponentialFit(fitPoints)
        if (Number.isFinite(b)) {
          fit = {
            text: t('experiment.fitExponential', { c: formatCoefficient(c, formatNumber), b: formatNumber(b, 2) }),
            at: (x) => c * b ** x,
          }
        }
      }
      return {
        label: `${option?.label ?? keyOf(s)} · ${option?.notation.startsWith('O(') ? math(option.notation) : (option?.notation ?? '')}`,
        color: SERIES_COLORS[i % SERIES_COLORS.length],
        points: points[i].map((p) => ({ x: p.n, y: p.median, limited: p.limited })),
        fit,
      }
    })
  }, [rows, config, seriesOptions, t, formatNumber])

  const running = status === 'running'
  const percent = progress.total ? Math.round((100 * progress.done) / progress.total) : 0
  const anyLimited = chartSeries.some((s) => s.points.some((p) => p.limited))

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
          {chartSeries.some((s) => s.fit) && (
            <>
              <ul className="fits">
                {chartSeries.map(
                  (s) =>
                    s.fit && (
                      <li key={s.label}>
                        <span className="legend__swatch legend__swatch--dashed" style={{ borderColor: s.color }} />
                        <span>
                          <RichText text={`${s.label}: ${s.fit.text}`} />
                        </span>
                      </li>
                    ),
                )}
              </ul>
              <p className="note">{t('experiment.fitNote')}</p>
            </>
          )}
          {anyLimited && (
            <p className="note">{t('experiment.hollow')}</p>
          )}
        </div>
      </div>
    </section>
  )
}
