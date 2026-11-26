import { useI18n } from '../i18n'

export interface ChartSeries {
  label: string
  color: string
  points: { x: number; y: number; limited: number }[]
  /** Fitted growth curve, drawn dashed. */
  fit: { text: string; at: (x: number) => number } | null
}

interface ExperimentChartProps {
  series: ChartSeries[]
  xMin: number
  xMax: number
  scale: 'linear' | 'log'
}

const W = 760
const H = 380
const M = { top: 20, right: 24, bottom: 48, left: 78 }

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
export function ExperimentChart({ series, xMin, xMax, scale }: ExperimentChartProps) {
  const { t, formatNumber, locale } = useI18n()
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
  const xStep = xMax - xMin > 30 ? 6 : xMax - xMin > 14 ? 4 : 2
  for (let v = xMin; v <= xMax; v += xStep) xTicks.push(v)

  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t('chart.label')}>
      <g className="chart__grid">
        {yTicks.map((tick) => (
          <g key={tick}>
            <line x1={M.left} x2={W - M.right} y1={y(tick)} y2={y(tick)} />
            <text x={M.left - 8} y={y(tick)} textAnchor="end" dominantBaseline="middle">
              {compact.format(tick)}
            </text>
          </g>
        ))}
        {xTicks.map((tick) => (
          <text key={tick} x={x(tick)} y={H - M.bottom + 18} textAnchor="middle">
            {tick}
          </text>
        ))}
      </g>
      <line className="chart__axis" x1={M.left} x2={W - M.right} y1={M.top + plotH} y2={M.top + plotH} />
      <line className="chart__axis" x1={M.left} x2={M.left} y1={M.top} y2={M.top + plotH} />
      <text className="chart__label" x={M.left + plotW / 2} y={H - 8} textAnchor="middle">
        {t('chart.xAxis')}
      </text>
      <text
        className="chart__label"
        transform={`translate(16 ${M.top + plotH / 2}) rotate(-90)`}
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
              stroke={s.color}
              strokeWidth={1.5}
              strokeDasharray="5 4"
              opacity={0.75}
              points={fitSamples(xMin, xMax)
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
            stroke={s.color}
            strokeWidth={2.5}
            strokeLinejoin="round"
            points={s.points.map((p) => `${x(p.x)},${y(p.y)}`).join(' ')}
          />
          {s.points.map((p) => (
            <circle
              key={p.x}
              cx={x(p.x)}
              cy={y(p.y)}
              r={p.limited ? 5 : 3.5}
              fill={p.limited ? '#fff' : s.color}
              stroke={s.color}
              strokeWidth={2}
            >
              <title>
                {t(p.limited ? 'chart.pointLimited' : 'chart.point', {
                  series: s.label,
                  n: p.x,
                  median: formatNumber(p.y, Number.isInteger(p.y) ? 0 : 1),
                  limited: p.limited,
                })}
              </title>
            </circle>
          ))}
        </g>
      ))}
    </svg>
  )
}
