import { useI18n } from '../i18n'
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
}

interface ExperimentChartProps {
  series: ChartSeries[]
  xMin: number
  xMax: number
  scale: 'linear' | 'log'
  /** What x is: the number of guests (default) or the average degree of the difficulty sweep. */
  axis?: 'n' | 'd'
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
export function ExperimentChart({ series, xMin, xMax, scale, axis = 'n' }: ExperimentChartProps) {
  const { t, formatNumber, locale } = useI18n()
  const narrow = useMediaQuery('(max-width: 760px)')
  const { W, H, M } = narrow ? NARROW : WIDE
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
  const xStep = axis === 'd' ? 1 : narrow ? (span > 24 ? 12 : span > 12 ? 6 : 4) : span > 30 ? 6 : span > 14 ? 4 : 2
  for (let v = xMin; v <= xMax; v += xStep) xTicks.push(v)
  // Semi-log paper: a printed line at every 2..9 inside each decade, heavier at the decades.
  const minorY: number[] = []
  if (scale === 'log') {
    for (let d = 0; d < yTicks.length - 1; d++) for (let j = 2; j <= 9; j++) minorY.push(j * 10 ** d)
  }
  const verticals: number[] = []
  for (let v = xMin; v <= xMax; v += axis === 'd' ? 0.5 : 2) verticals.push(v)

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
                    n: formatNumber(p.x, Number.isInteger(p.x) ? 0 : 1),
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
