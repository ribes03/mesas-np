import { useEffect, useMemo, useRef, useState } from 'react'
import type { ExperimentRequest, ExperimentResponse } from '../experiment/messages'
import {
  DEFAULT_EXPERIMENT,
  DEGREE_SWEEP,
  EXPERIMENT_MAX_N,
  experimentCsv,
  findWall,
  flowOutcomes,
  hardnessPeak,
  medians,
  negativeChecks,
  medianSetup,
  MIN_EXPERIMENT_N,
  type ExperimentConfig,
  type ExperimentRow,
  type ExperimentSeries,
  type HardnessPeak,
  type Sweep,
  type Wall,
} from '../experiment/runExperiment'
import { fitGrowth, MIN_FIT_SIZES, type GrowthFit } from '../experiment/fit'
import { useI18n } from '../i18n'
import { math } from './notation'
import { RichText } from './RichText'
import { STRUCTURES, type Structure } from '../model/generator'
import { downloadText } from './download'
import { ExperimentChart, type ChartSeries } from './ExperimentChart'
import { FlowOutcomes } from './FlowOutcomes'
import { formatDuration } from './formatDuration'
import { WallSummary, type EarlierWalls } from './WallSummary'
import { PeakSummary, type EarlierPeaks } from './PeakSummary'
import { NegativeCheckSummary } from './NegativeCheckSummary'

export interface SeriesOption extends ExperimentSeries {
  label: string
  defaultOn: boolean
  /** Big-O notation shown in the legend. */
  notation: string
  /** Polynomial series get a linear fit, exponential ones an exponential fit. */
  kind: 'polynomial' | 'exponential'
  /** May end "stuck" (gradient flow): charted by outcome, not by a growth fit. */
  oneSided: boolean
  /** Not run above this many guests (spectral ordering); null when uncapped. */
  maxGuests: number | null
}

interface ExperimentProps {
  seriesOptions: SeriesOption[]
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

/** A chart series plus what the text under the chart says about its wall. */
type SeriesView = ChartSeries & {
  key: string
  wallInfo: Wall | null
  peak: HardnessPeak | null
  maxGuests: number | null
  growth: GrowthFit
}

/** A finished run, kept so the next one can be compared with it (walls at another step limit). */
interface PastRun {
  config: ExperimentConfig
  walls: Map<string, Wall>
  peaks: Map<string, HardnessPeak>
}

/** Same series, structure, seeds and step limit: only the size of the difficulty sweep may differ. */
function sameExceptSize(a: ExperimentConfig, b: ExperimentConfig): boolean {
  const strip = (c: ExperimentConfig) =>
    JSON.stringify({ ...c, maxN: 0, minN: 0, sizeStep: 0, averageDegree: 0, stopAfterWall: false })
  return strip(a) === strip(b)
}

/** Same weddings and series, only the step limit (and the stop-after-wall switch) may differ. */
function sameExceptLimit(a: ExperimentConfig, b: ExperimentConfig): boolean {
  const strip = (c: ExperimentConfig) => JSON.stringify({ ...c, stepLimit: 0, stopAfterWall: false })
  return strip(a) === strip(b)
}

type Status = 'idle' | 'running' | 'finished' | 'cancelled' | 'failed'

/** 3 significant digits, switching to scientific notation for tiny or huge values. */
function formatCoefficient(c: number, formatNumber: (value: number, fractionDigits?: number) => string): string {
  if (c >= 0.01 && c < 1e6) {
    const digits = Math.max(0, 2 - Math.floor(Math.log10(c)))
    return formatNumber(+c.toPrecision(3), digits)
  }
  return c.toExponential(2)
}

const keyOf = (s: ExperimentSeries) => `${s.algorithmId}@${s.k}${s.heuristic ? '+dsatur' : ''}`

/** A whole number in [min, max], or null. */
function intIn(raw: string, min: number, max: number): number | null {
  const v = Number(raw)
  return Number.isInteger(v) && v >= min && v <= max ? v : null
}

/** Runs many hard weddings per size in a Web Worker and charts the median number of steps. */
export function Experiment({ seriesOptions, maxStepLimit, version }: ExperimentProps) {
  const { t, formatNumber } = useI18n()
  const [minN, setMinN] = useState(DEFAULT_EXPERIMENT.minN)
  const [maxN, setMaxN] = useState(DEFAULT_EXPERIMENT.maxN)
  const [sizeStep, setSizeStep] = useState(DEFAULT_EXPERIMENT.sizeStep)
  const [averageDegree, setAverageDegree] = useState(DEFAULT_EXPERIMENT.averageDegree)
  const [stopAfterWall, setStopAfterWall] = useState(DEFAULT_EXPERIMENT.stopAfterWall)
  const [checkNegatives, setCheckNegatives] = useState(DEFAULT_EXPERIMENT.checkNegatives)
  const [samples, setSamples] = useState(DEFAULT_EXPERIMENT.samples)
  const [baseSeed, setBaseSeed] = useState(DEFAULT_EXPERIMENT.baseSeed)
  const [stepLimit, setStepLimit] = useState(DEFAULT_EXPERIMENT.stepLimit)
  const [structure, setStructure] = useState<Structure>(DEFAULT_EXPERIMENT.structure)
  const [sweep, setSweep] = useState<Sweep>(DEFAULT_EXPERIMENT.sweep)
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(seriesOptions.filter((s) => s.defaultOn).map(keyOf)),
  )
  const [scale, setScale] = useState<'linear' | 'log'>('log')
  const [status, setStatus] = useState<Status>('idle')
  const [error, setError] = useState<string | null>(null) // raw reason; translated when shown
  const [progress, setProgress] = useState({ done: 0, total: 0 })
  // Time per run of the last finished size, for a rough estimate of the time left.
  const [lastPoint, setLastPoint] = useState<{ ms: number; runs: number } | null>(null)
  const [rows, setRows] = useState<ExperimentRow[]>([])
  const [config, setConfig] = useState<ExperimentConfig | null>(null)
  const worker = useRef<Worker | null>(null)
  const [history, setHistory] = useState<PastRun[]>([])

  useEffect(() => () => worker.current?.terminate(), [])

  const chartSeries: SeriesView[] = useMemo(() => {
    if (!config) return []
    const points = medians(rows, config.series.length, config.sweep)
    return config.series.flatMap((s, i) => {
      const option = seriesOptions.find((o) => keyOf(o) === keyOf(s))
      // One-sided methods have no meaningful step growth: they get their own outcome chart below.
      if (option?.oneSided) return []
      // Only sizes below the wall (the first capped median) are fitted (see fitGrowth).
      const growth = fitGrowth(points[i], option?.kind ?? 'exponential')
      const wall = config.sweep === 'size' ? findWall(points[i]) : null
      let fit: ChartSeries['fit'] = null
      let fitText: string
      if (config.sweep === 'degree') {
        fitText = t('experiment.noFitSweep')
      } else if (growth.status === 'tooFewSizes') {
        fitText = t('experiment.noFit', { sizes: growth.sizes, min: MIN_FIT_SIZES })
      } else {
        const formula =
          growth.kind === 'linear'
            ? t('experiment.fitLinear', { a: formatNumber(growth.a, 2) })
            : t('experiment.fitExponential', {
                c: formatCoefficient(growth.c, formatNumber),
                b: formatNumber(growth.b, 2),
              })
        fitText = t('experiment.fitScope', { fit: formula, sizes: growth.sizes, from: growth.minN, to: growth.maxN })
        const g = growth
        fit = { at: g.kind === 'linear' ? (x) => g.a * x : (x) => g.c * g.b ** x, maxN: g.maxN }
      }
      return [{
        label: `${option?.label ?? keyOf(s)} · ${option?.notation.startsWith('O(') ? math(option.notation) : (option?.notation ?? '')}`,
        color: SERIES_COLORS[i % SERIES_COLORS.length],
        points: points[i].map((p) => ({ x: p.n, y: p.median, limited: p.limited, runs: p.runs, capped: p.capped })),
        fit,
        fitText,
        wall: wall?.wall ?? null,
        wallInfo: wall,
        peak: config.sweep === 'degree' ? hardnessPeak(points[i]) : null,
        maxGuests: option?.maxGuests ?? null,
        growth,
        key: keyOf(s),
      }]
    })
  }, [rows, config, seriesOptions, t, formatNumber])

  // Gradient flow and any other one-sided method: where it reaches a plan and where it gets stuck.
  const outcomeViews = useMemo(() => {
    if (!config) return []
    return config.series.flatMap((s, i) => {
      const option = seriesOptions.find((o) => keyOf(o) === keyOf(s))
      if (!option?.oneSided) return []
      return [{ key: keyOf(s), label: option.label, outcomes: flowOutcomes(rows, i, config.sweep) }]
    })
  }, [rows, config, seriesOptions])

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

  const start = () => {
    worker.current?.terminate()
    // Keep the finished run, so this one can show how far each wall moved with another step limit.
    if (status === 'finished' && config) {
      const walls = new Map(chartSeries.flatMap((s) => (s.wallInfo ? [[s.key, s.wallInfo] as const] : [])))
      const peaks = new Map(chartSeries.flatMap((s) => (s.peak ? [[s.key, s.peak] as const] : [])))
      setHistory((past) => [...past.slice(-7), { config, walls, peaks }])
    }
    const next: ExperimentConfig = {
      ...DEFAULT_EXPERIMENT,
      minN: Math.min(minN, maxN),
      maxN,
      sizeStep,
      averageDegree,
      stopAfterWall,
      checkNegatives,
      samples,
      baseSeed,
      stepLimit,
      structure,
      sweep,
      series: seriesOptions
        .filter((s) => selected.has(keyOf(s)))
        .map(({ algorithmId, k, heuristic }) => (heuristic === undefined ? { algorithmId, k } : { algorithmId, k, heuristic })),
    }
    const w = new Worker(new URL('../experiment/experiment.worker.ts', import.meta.url), { type: 'module' })
    worker.current = w
    setConfig(next)
    setRows([])
    setError(null)
    setProgress({ done: 0, total: 0 })
    setLastPoint(null)
    setStatus('running')
    w.onmessage = (event: MessageEvent<ExperimentResponse>) => {
      const message = event.data
      if (message.type === 'rows') {
        setRows((previous) => previous.concat(message.rows))
        setProgress({ done: message.done, total: message.total })
      } else if (message.type === 'point') {
        if (message.runs > 0) setLastPoint({ ms: message.ms, runs: message.runs })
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

  const running = status === 'running'
  const percent = progress.total ? Math.round((100 * progress.done) / progress.total) : 0
  const timeLeft =
    running && lastPoint && progress.total > progress.done
      ? formatDuration(((progress.total - progress.done) * lastPoint.ms) / lastPoint.runs, formatNumber)
      : null
  const earlier: EarlierWalls | null = useMemo(() => {
    if (!config || config.sweep !== 'size') return null
    const match = [...history]
      .reverse()
      .find((p) => p.config !== config && p.config.stepLimit !== config.stepLimit && sameExceptLimit(p.config, config))
    return match ? { stepLimit: match.config.stepLimit, walls: match.walls } : null
  }, [history, config])
  const earlierPeaks: EarlierPeaks | null = useMemo(() => {
    if (!config || config.sweep !== 'degree') return null
    const match = [...history]
      .reverse()
      .find((p) => p.config !== config && p.config.maxN !== config.maxN && sameExceptSize(p.config, config))
    return match ? { n: match.config.maxN, peaks: match.peaks } : null
  }, [history, config])
  const peakRows =
    config && config.sweep === 'degree' && rows.length > 0
      ? chartSeries.flatMap((s) => (s.peak ? [{ key: s.key, label: s.label, peak: s.peak }] : []))
      : []
  // Every exact series with its "no plan" verdicts and how the independent re-check went.
  const negativeRows =
    config && config.checkNegatives
      ? config.series.flatMap((s, i) => {
          const option = seriesOptions.find((o) => keyOf(o) === keyOf(s))
          if (option?.oneSided) return []
          return [{ key: keyOf(s), label: option?.label ?? keyOf(s), series: i, checks: negativeChecks(rows, i) }]
        })
      : []
  const disagreementCount = negativeRows.reduce((a, r) => a + r.checks.disagreements.length, 0)
  const nameOf = (algorithmId: string, heuristic: boolean) => {
    const option = seriesOptions.find((o) => o.algorithmId === algorithmId && Boolean(o.heuristic) === heuristic)
    return option ? option.label.replace(/,[^,]*$/, '') : algorithmId
  }
  const wallRows =
    config && config.sweep === 'size' && rows.length > 0
      ? chartSeries.flatMap((s) =>
          s.wallInfo
            ? [
                {
                  key: s.key,
                  label: s.label,
                  color: s.color,
                  wall: s.wallInfo,
                  maxGuests: s.maxGuests,
                  fit:
                    s.growth.status === 'fitted' && s.growth.kind === 'exponential'
                      ? { b: s.growth.b, from: s.growth.minN, to: s.growth.maxN }
                      : null,
                },
              ]
            : [],
        )
      : []
  const anyCapped = chartSeries.some((s) => s.points.some((p) => p.capped))

  return (
    <section className="panel experiment" aria-label={t('experiment.title')}>
      <div className="experiment__head">
        <h2>{t('experiment.title')}</h2>
        <p className="note">
          <RichText text={t('experiment.intro', { max: EXPERIMENT_MAX_N })} />
        </p>
      </div>
      <div className="experiment__body">
        <div className="experiment__settings">
          <div className="field field--row field--three">
            <label>
              <span>
                <span>
                  <RichText text={t('experiment.fromN')} />
                </span>
              </span>
              <input
                type="number"
                min={MIN_EXPERIMENT_N}
                max={EXPERIMENT_MAX_N}
                value={minN}
                disabled={running}
                onChange={(e) => {
                  const v = intIn(e.target.value, MIN_EXPERIMENT_N, EXPERIMENT_MAX_N)
                  if (v !== null) setMinN(v)
                }}
              />
            </label>
            <label>
              <span>
                <span>
                  <RichText text={t('experiment.upTo')} />
                </span>
              </span>
              <input
                type="number"
                min={MIN_EXPERIMENT_N + 4}
                max={EXPERIMENT_MAX_N}
                value={maxN}
                disabled={running}
                onChange={(e) => {
                  const v = intIn(e.target.value, MIN_EXPERIMENT_N + 4, EXPERIMENT_MAX_N)
                  if (v !== null) setMaxN(v)
                }}
              />
            </label>
            <label>
              <span>{t('experiment.sizeStep')}</span>
              <input
                type="number"
                min={1}
                max={50}
                value={sizeStep}
                disabled={running || sweep === 'degree'}
                onChange={(e) => {
                  const v = intIn(e.target.value, 1, 50)
                  if (v !== null) setSizeStep(v)
                }}
              />
            </label>
          </div>
          {minN > maxN && <p className="note">{t('experiment.minAboveMax', { n: maxN })}</p>}
          <label className="field">
            <span>
              <span>
                <RichText text={t('experiment.averageDegree')} />
              </span>
            </span>
            <input
              type="number"
              min={1}
              max={9}
              step={0.05}
              value={averageDegree}
              disabled={running || sweep === 'degree'}
              onChange={(e) => {
                const v = Number(e.target.value)
                if (Number.isFinite(v) && v >= 1 && v <= 9) setAverageDegree(v)
              }}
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
                  const v = intIn(e.target.value, 1, 100)
                  if (v !== null) setSamples(v)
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
          <label className="field">
            <span>{t('experiment.sweep')}</span>
            <select value={sweep} disabled={running} onChange={(e) => setSweep(e.target.value as Sweep)}>
              <option value="size">{t('experiment.sweep.size')}</option>
              <option value="degree">
                {t('experiment.sweep.degree', {
                  n: maxN,
                  from: formatNumber(DEGREE_SWEEP[0]),
                  to: formatNumber(DEGREE_SWEEP[DEGREE_SWEEP.length - 1]),
                })}
              </option>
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
          </fieldset>
          <label className="check">
            <input
              type="checkbox"
              checked={stopAfterWall}
              disabled={running || sweep === 'degree'}
              onChange={(e) => setStopAfterWall(e.target.checked)}
            />
            <span>{t('experiment.stopAfterWall')}</span>
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={checkNegatives}
              disabled={running}
              onChange={(e) => setCheckNegatives(e.target.checked)}
            />
            <span>{t('experiment.checkNegatives')}</span>
          </label>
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
                {status === 'running' && timeLeft && ` ${t('experiment.timeLeft', { time: timeLeft })}`}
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
          {disagreementCount > 0 && (
            <p className="error" role="alert">
              {t('experiment.disagreements', { count: formatNumber(disagreementCount) })}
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
            <ExperimentChart
              series={chartSeries}
              xMin={config.sweep === 'degree' ? DEGREE_SWEEP[0] : config.minN}
              xMax={config.sweep === 'degree' ? DEGREE_SWEEP[DEGREE_SWEEP.length - 1] : config.maxN}
              xGrid={config.sweep === 'degree' ? DEGREE_SWEEP[1] - DEGREE_SWEEP[0] : config.sizeStep}
              scale={scale}
              axis={config.sweep === 'degree' ? 'd' : 'n'}
              stepLimit={config.stepLimit}
            />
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
              {config && wallRows.length > 0 && (
                <WallSummary rows={wallRows} stepLimit={config.stepLimit} maxN={config.maxN} earlier={earlier} />
              )}
              {config && peakRows.length > 0 && <PeakSummary rows={peakRows} n={config.maxN} earlier={earlierPeaks} />}
              {config && negativeRows.length > 0 && (
                <NegativeCheckSummary rows={negativeRows} config={config} nameOf={nameOf} />
              )}
              {setupLines.length > 0 && (
                <ul className="fits fits--setup">
                  {setupLines.map((line) => (
                    <li key={line}>
                      <span>
                        <RichText text={line} />
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
          {anyCapped && (
            <p className="note">{t('experiment.hollow')}</p>
          )}
          {config && outcomeViews.length > 0 && chartSeries.length === 0 && rows.length > 0 && (
            <p className="note">{t('experiment.onlyOneSided')}</p>
          )}
          {config &&
            outcomeViews.map((view) => (
              <FlowOutcomes key={view.key} label={view.label} outcomes={view.outcomes} sweep={config.sweep} />
            ))}
        </div>
      </div>
    </section>
  )
}
