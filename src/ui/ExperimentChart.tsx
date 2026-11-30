import { useI18n } from '../i18n'
import { xDigits } from './xDigits'
import { toPlainText } from './notation'
import { SvgRichText } from './RichText'
import { useMediaQuery } from './useMediaQuery'

export interface ChartSeries {
  label: string
  color: string
  /** One median per size. `capped`: the median itself hit the step limit (drawn hollow). */
  points: { x: number; y: number; limited: number; runs: number; capped: boolean }[]
  /** Fitted growth curve, drawn dashed up to the largest size it was fitted on. */
  fit: { at: (x: number) => number; maxN: number } | null
  /** The fitted formula with its scope, or why there is no fit. */
  fitText: string
  /** Smallest size whose median hit the step limit (marked with a vertical line); null if none. */
  wall: number | null
}

interface ExperimentChartProps {
  series: ChartSeries[]
  xMin: number
  xMax: number
  scale: 'linear' | 'log'
  /** What x is: the number of guests (default) or the average degree of the difficulty sweep. */
  axis?: 'n' | 'd'
  /** Spacing of the faint vertical rules (the size step, or the degree step). */
  xGrid?: number
  /** Drawn as a horizontal rule when it is within the chart's range. */
  stepLimit?: number
}

/** Two geometries: on a phone the chart gets a narrower drawing so its text stays readable. */
const WIDE = { W: 760, H: 380, M: { top: 16, right: 20, bottom: 50, left: 70 } }
const NARROW = { W: 400, H: 340, M: { top: 14, right: 12, bottom: 50, left: 50 } }

function niceStep(range: number, targetTicks: number): number {
  const raw = range / targetTicks
  const power = 10 ** Math.floor(Math.log10(raw))
  const fraction = raw / power
  return (fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10) * power
}

function fitSamples(from: number, to: number): number[] {
  const steps = 60
  return Array.from({ length: steps + 1 }, (_, i) => from + ((to - from) * i) / steps)
}

/** Median steps against number of guests, hand-drawn in SVG, with a linear or log Y axis. */
export function ExperimentChart({ series, xMin, xMax, scale, axis = 'n', xGrid, stepLimit }: ExperimentChartProps) {
  const { t, formatNumber, locale } = useI18n()
  const narrow = useMediaQuery('(max-width: 760px)')
  const geometry = narrow ? NARROW : WIDE
  // Wall labels sit in a band above the plot, one line per series with a wall.
  const walled = series.filter((s) => s.wall !== null)
  const W = geometry.W
  const H = geometry.H + 15 * walled.length
  const M = { ...geometry.M, top: geometry.M.top + 15 * walled.length }
  const compact = new Intl.NumberFormat(locale, { notation: 'compact', maximumSignificantDigits: 3 })
  const allY = series.flatMap((s) => s.points.map((p) => p.y))
  const maxY = Math.max(1, ...allY)
  const plotW = W - M.left - M.right
  const plotH = H - M.top - M.bottom

  const x = (v: number) => M.left + ((v - xMin) / Math.max(1, xMax - xMin)) * plotW
  let y: (v: number) => number
  let yTicks: number[]
  if (scale === 'log') {
    const top = Math.max(1, Math.ceil(Math.log10(maxY)))
    y = (v) => M.top + plotH - (Math.log10(Math.max(1, v)) / top) * plotH
    yTicks = Array.from({ length: top + 1 }, (_, i) => 10 ** i)
  } else {
    const step = niceStep(maxY, 5)
    const top = Math.ceil(maxY / step) * step
    y = (v) => M.top + plotH - (v / top) * plotH
    yTicks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step)
  }
  const xTicks: number[] = []
  const span = xMax - xMin
  const xStep =
    axis === 'd' ? 1 : span > 30 ? niceStep(span, narrow ? 4 : 8) : narrow ? (span > 24 ? 12 : span > 12 ? 6 : 4) : span > 14 ? 4 : 2
  // Ticks at multiples of the step (plus the first size), so 6 … 400 reads 6, 50, 100, …
  if (axis === 'd' || span <= 30) for (let v = xMin; v <= xMax + 1e-9; v += xStep) xTicks.push(v)
  else {
    xTicks.push(xMin)
    for (let v = Math.ceil((xMin + xStep / 2) / xStep) * xStep; v <= xMax; v += xStep) xTicks.push(v)
  }
  // Semi-log paper: a printed line at every 2..9 inside each decade, heavier at the decades.
  const minorY: number[] = []
  if (scale === 'log') {
    for (let d = 0; d < yTicks.length - 1; d++) for (let j = 2; j <= 9; j++) minorY.push(j * 10 ** d)
  }
  const verticals: number[] = []
  // Faint rules at every measured x, unless they would be closer than ~4px.
  const grid = Math.max(xGrid ?? (axis === 'd' ? 0.5 : 2), (4 * Math.max(1, span)) / plotW)
  for (let v = xMin; v <= xMax + 1e-9; v += grid) verticals.push(v)
  const showLimit = stepLimit !== undefined && stepLimit <= maxY * 1.05

  return (
    <svg className={narrow ? 'chart chart--narrow' : 'chart'} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t('chart.label')}>
      <g className="chart__minor">
        {minorY.map((v) => (
          <line key={v} x1={M.left} x2={W - M.right} y1={y(v)} y2={y(v)} />
        ))}
        {verticals.map((v) => (
          <line key={v} x1={x(v)} x2={x(v)} y1={M.top} y2={M.top + plotH} />
        ))}
      </g>
      <g className="chart__grid">
        {yTicks.map((tick) => (
          <g key={tick}>
            <line x1={M.left} x2={W - M.right} y1={y(tick)} y2={y(tick)} />
            <text x={M.left - 10} y={y(tick)} textAnchor="end" dominantBaseline="middle">
              {scale === 'log' ? (
                <>
                  10
                  <tspan dy="-0.45em" fontSize="0.75em">
                    {Math.round(Math.log10(tick))}
                  </tspan>
                </>
              ) : (
                compact.format(tick)
              )}
            </text>
          </g>
        ))}
        {xTicks.map((tick) => (
          <text key={tick} className="chart__xtick" x={x(tick)} y={H - M.bottom + 20} textAnchor="middle">
            {tick}
          </text>
        ))}
      </g>
      <line className="chart__axis" x1={M.left} x2={W - M.right} y1={M.top + plotH} y2={M.top + plotH} />
      <line className="chart__axis" x1={M.left} x2={M.left} y1={M.top} y2={M.top + plotH} />
      <text className="chart__label" x={M.left + plotW / 2} y={H - 8} textAnchor="middle">
        <SvgRichText text={t(axis === 'd' ? 'chart.xAxisDegree' : 'chart.xAxis')} />
      </text>
      <text
        className="chart__label"
        transform={`translate(18 ${M.top + plotH / 2}) rotate(-90)`}
        textAnchor="middle"
      >
        {t(scale === 'log' ? 'chart.yAxisLog' : 'chart.yAxis')}
      </text>
      {showLimit && (
        <g className="chart__limit">
          <line x1={M.left} x2={W - M.right} y1={y(stepLimit)} y2={y(stepLimit)} />
          <text x={W - M.right - 4} y={y(stepLimit) - 5} textAnchor="end">
            {t('chart.stepLimit', { limit: compact.format(stepLimit) })}
          </text>
        </g>
      )}
      {walled.map(
        (s, i) =>
          s.wall !== null && (
            <g key={`wall-${s.label}`} className="chart__wall">
              <line
                x1={x(s.wall)}
                x2={x(s.wall)}
                y1={M.top - 15 * (walled.length - i) + 4}
                y2={M.top + plotH}
                style={{ stroke: s.color }}
                strokeWidth={1.25}
                strokeDasharray="2 3"
              />
              <text
                x={x(s.wall) + (x(s.wall) > M.left + plotW * 0.8 ? -4 : 4)}
                y={M.top - 15 * (walled.length - i) + 12}
                textAnchor={x(s.wall) > M.left + plotW * 0.8 ? 'end' : 'start'}
                style={{ fill: s.color }}
              >
                {toPlainText(t('chart.wall', { n: s.wall }))}
              </text>
            </g>
          ),
      )}
      {series.map(
        (s) =>
          s.fit && (
            <polyline
              key={`fit-${s.label}`}
              fill="none"
              style={{ stroke: s.color }}
              strokeWidth={1.25}
              strokeDasharray="5 4"
              points={fitSamples(xMin, s.fit.maxN)
                .map((v) => [v, s.fit!.at(v)] as const)
                .filter(([, w]) => Number.isFinite(w) && w <= maxY * 1.05)
                .map(([v, w]) => `${x(v)},${y(Math.max(scale === 'log' ? 1 : 0, w))}`)
                .join(' ')}
            />
          ),
      )}
      {series.map((s) => (
        <g key={s.label}>
          <polyline
            fill="none"
            style={{ stroke: s.color }}
            strokeWidth={2}
            strokeLinejoin="round"
            points={s.points.map((p) => `${x(p.x)},${y(p.y)}`).join(' ')}
          />
          {s.points.map((p) => (
            <circle
              key={p.x}
              cx={x(p.x)}
              cy={y(p.y)}
              r={p.capped ? 4.5 : 3.25}
              style={{ fill: p.capped ? 'var(--sheet)' : s.color, stroke: s.color }}
              strokeWidth={1.5}
            >
              <title>
                {toPlainText(
                  t(p.capped ? 'chart.pointCapped' : p.limited ? 'chart.pointLimited' : 'chart.point', {
                    series: s.label,
                    axis: axis === 'd' ? '$d$' : '$n$',
                    n: formatNumber(p.x, xDigits(p.x)),
                    median: formatNumber(p.y, Number.isInteger(p.y) ? 0 : 1),
                    limited: p.limited,
                    runs: p.runs,
                  }),
                )}
              </title>
            </circle>
          ))}
        </g>
      ))}
    </svg>
  )
}
