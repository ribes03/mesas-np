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
import { t } from '../i18n'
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

const SERIES_COLORS = ['#2f5bd3', '#c62828', '#1a7f4b', '#8e44ad', '#b35c00', '#00838f']

type Status = 'idle' | 'running' | 'finished' | 'cancelled' | 'failed'

/** 3 significant digits, switching to scientific notation for tiny or huge values. */
function formatCoefficient(c: number): string {
  return c >= 0.01 && c < 1e6 ? String(+c.toPrecision(3)) : c.toExponential(2)
}

const keyOf = (s: ExperimentSeries) => `${s.algorithmId}@${s.k}`

/** Runs many hard weddings per size in a Web Worker and charts the median number of steps. */
export function Experiment({ seriesOptions, maxGuests, maxStepLimit, version }: ExperimentProps) {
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
  const [error, setError] = useState<string | null>(null)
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
      setError(event.message || 'The experiment worker failed')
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
        if (Number.isFinite(a)) fit = { text: t('experiment.fitLinear', { a: a.toFixed(2) }), at: (x) => a * x }
      } else if (fitPoints.length >= 2 && option?.kind === 'exponential') {
        const { c, b } = exponentialFit(fitPoints)
        if (Number.isFinite(b)) {
          fit = {
            text: t('experiment.fitExponential', { c: formatCoefficient(c), b: b.toFixed(2) }),
            at: (x) => c * b ** x,
          }
        }
      }
      return {
        label: `${option?.label ?? keyOf(s)} · ${option?.notation ?? ''}`,
        color: SERIES_COLORS[i % SERIES_COLORS.length],
        points: points[i].map((p) => ({ x: p.n, y: p.median, limited: p.limited })),
        fit,
      }
    })
  }, [rows, config, seriesOptions])

  const running = status === 'running'
  const percent = progress.total ? Math.round((100 * progress.done) / progress.total) : 0
  const anyLimited = chartSeries.some((s) => s.points.some((p) => p.limited))

  return (
    <section className="panel experiment" aria-label="Experiment">
      <div className="experiment__head">
        <h2>Experiment</h2>
        <p className="note">
          For n = {MIN_EXPERIMENT_N}, {MIN_EXPERIMENT_N + 2}, … up to the maximum, generate several <em>hard</em>{' '}
          weddings per size and count the steps each method takes. On a log scale, exponential growth is a rising
          straight line and polynomial growth stays nearly flat.
        </p>
      </div>
      <div className="experiment__body">
        <div className="experiment__settings">
          <label className="field">
            <span>
              Up to n <output>{maxN}</output>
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
              <span>Weddings per size</span>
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
              <span>First seed</span>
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
            <span>Step limit per run</span>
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
            <legend>Methods</legend>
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
              <span>Use the heuristic where supported</span>
            </label>
          </fieldset>
          <div className="buttons">
            {running ? (
              <button type="button" onClick={cancel}>
                Cancel
              </button>
            ) : (
              <button type="button" className="primary" onClick={start} disabled={selected.size === 0}>
                Run experiment
              </button>
            )}
            <button
              type="button"
              disabled={!config || rows.length === 0 || running}
              onClick={() =>
                config && downloadText('experiment.csv', experimentCsv(rows, config, version), 'text/csv')
              }
            >
              Export CSV
            </button>
          </div>
          {status !== 'idle' && (
            <div className="progress" role="status">
              <progress value={progress.done} max={progress.total || 1} />
              <span>
                {status === 'running' && `Running… ${progress.done} / ${progress.total || '?'} runs (${percent}%)`}
                {status === 'finished' && `Done: ${progress.done} runs.`}
                {status === 'cancelled' && `Cancelled after ${progress.done} runs.`}
                {status === 'failed' && 'Failed.'}
              </span>
            </div>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </div>
        <div className="experiment__chart">
          <div className="experiment__toolbar">
            <div className="segmented" role="radiogroup" aria-label="Scale">
              {(['linear', 'log'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-checked={scale === s}
                  className={scale === s ? 'active' : ''}
                  onClick={() => setScale(s)}
                >
                  {s === 'linear' ? 'Linear' : 'Logarithmic'}
                </button>
              ))}
            </div>
            <ul className="legend">
              {chartSeries.map((s) => (
                <li key={s.label}>
                  <span className="legend__swatch" style={{ background: s.color }} />
                  {s.label}
                </li>
              ))}
            </ul>
          </div>
          {config ? (
            <ExperimentChart series={chartSeries} xMin={MIN_EXPERIMENT_N} xMax={config.maxN} scale={scale} />
          ) : (
            <p className="chart-placeholder">Run the experiment to draw the chart.</p>
          )}
          {chartSeries.some((s) => s.fit) && (
            <>
              <ul className="fits">
                {chartSeries.map(
                  (s) =>
                    s.fit && (
                      <li key={s.label} style={{ color: s.color }}>
                        {s.label}: {s.fit.text}
                      </li>
                    ),
                )}
              </ul>
              <p className="note">{t('experiment.fitNote')}</p>
            </>
          )}
          {anyLimited && (
            <p className="note">
              Hollow points: some runs hit the step limit, so the real median is at least that high.
            </p>
          )}
        </div>
      </div>
    </section>
  )
}
