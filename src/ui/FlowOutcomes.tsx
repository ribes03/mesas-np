import type { FlowOutcome, Sweep } from '../experiment/runExperiment'
import { useI18n } from '../i18n'
import { xDigits } from './xDigits'
import { RichText, SvgRichText } from './RichText'

interface FlowOutcomesProps {
  /** Series label, e.g. "Gradient flow (continuous), 3 tables". */
  label: string
  outcomes: FlowOutcome[]
  sweep: Sweep
}

const W = 760
const H = 300
const M = { top: 14, right: 20, bottom: 50, left: 62 }

/** The three outcome lines: verified plan, stuck, step limit. Told apart by stroke as well as colour. */
const LINES = [
  { key: 'found', color: 'var(--ruling)', dash: undefined },
  { key: 'stuck', color: 'var(--ochre)', dash: '6 3' },
  { key: 'limit', color: 'var(--ink-2)', dash: '1.5 3' },
] as const

/**
 * Where a one-sided method gets stuck: the share of runs that reach a verified plan, get stuck or
 * hit the limit at each n (or average degree), and how many stuck runs actually had a plan.
 */
export function FlowOutcomes({ label, outcomes, sweep }: FlowOutcomesProps) {
  const { t, formatNumber } = useI18n()
  if (outcomes.length === 0) return null
  const xs = outcomes.map((o) => o.x)
  const xMin = Math.min(...xs)
  const xMax = Math.max(...xs)
  const plotW = W - M.left - M.right
  const plotH = H - M.top - M.bottom
  const x = (v: number) => M.left + ((v - xMin) / Math.max(1e-9, xMax - xMin)) * plotW
  const y = (share: number) => M.top + plotH - share * plotH
  const axis = sweep === 'degree' ? '$d$' : '$n$'
  const percent = (part: number, whole: number) => (whole ? formatNumber((100 * part) / whole) : '—')

  const totals = outcomes.reduce(
    (acc, o) => ({
      runs: acc.runs + o.runs,
      found: acc.found + o.found,
      stuck: acc.stuck + o.stuck,
      solvable: acc.solvable + o.stuckSolvable,
      unsolvable: acc.unsolvable + o.stuckUnsolvable,
      unknown: acc.unknown + o.stuckUnknown,
    }),
    { runs: 0, found: 0, stuck: 0, solvable: 0, unsolvable: 0, unknown: 0 },
  )
  // Weddings known to have a plan: the ones the flow solved plus the stuck ones the exact method solved.
  const knownSolvable = totals.found + totals.solvable

  return (
    <div className="flow-outcomes">
      <h3>
        <RichText text={t('flowExp.title', { series: label })} />
      </h3>
      <p className="note note--warning">
        <RichText text={t('flowExp.framing')} />
      </p>
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t('flowExp.chartLabel')}>
        <g className="chart__grid">
          {[0, 0.25, 0.5, 0.75, 1].map((v) => (
            <g key={v}>
              <line x1={M.left} x2={W - M.right} y1={y(v)} y2={y(v)} />
              <text x={M.left - 10} y={y(v)} textAnchor="end" dominantBaseline="middle">
                {formatNumber(v * 100)} %
              </text>
            </g>
          ))}
          {/* Label whole and half degrees only, so 2, 2.25, … 7 does not crowd the axis. */}
          {outcomes.filter((o) => Number.isInteger(o.x * 2)).map((o) => (
            <text key={o.x} className="chart__xtick" x={x(o.x)} y={H - M.bottom + 20} textAnchor="middle">
              {formatNumber(o.x, xDigits(o.x))}
            </text>
          ))}
        </g>
        <line className="chart__axis" x1={M.left} x2={W - M.right} y1={M.top + plotH} y2={M.top + plotH} />
        <line className="chart__axis" x1={M.left} x2={M.left} y1={M.top} y2={M.top + plotH} />
        <text className="chart__label" x={M.left + plotW / 2} y={H - 8} textAnchor="middle">
          <SvgRichText text={t(sweep === 'degree' ? 'chart.xAxisDegree' : 'chart.xAxis')} />
        </text>
        <text className="chart__label" transform={`translate(16 ${M.top + plotH / 2}) rotate(-90)`} textAnchor="middle">
          {t('flowExp.yAxis')}
        </text>
        {LINES.map((line) => (
          <g key={line.key}>
            <polyline
              fill="none"
              style={{ stroke: line.color }}
              strokeWidth={2}
              strokeDasharray={line.dash}
              points={outcomes.map((o) => `${x(o.x)},${y(o[line.key] / o.runs)}`).join(' ')}
            />
            {outcomes.map((o) => (
              <circle key={o.x} cx={x(o.x)} cy={y(o[line.key] / o.runs)} r={3} style={{ fill: line.color }}>
                <title>
                  {t(`flowExp.point.${line.key}`, {
                    axis: sweep === 'degree' ? 'd' : 'n',
                    x: formatNumber(o.x, xDigits(o.x)),
                    count: o[line.key],
                    runs: o.runs,
                  })}
                </title>
              </circle>
            ))}
          </g>
        ))}
      </svg>
      <ul className="legend flow-outcomes__legend">
        {LINES.map((line) => (
          <li key={line.key}>
            <svg width="26" height="10" aria-hidden="true">
              <line x1="1" x2="25" y1="5" y2="5" style={{ stroke: line.color }} strokeWidth={2} strokeDasharray={line.dash} />
            </svg>
            <span>{t(`flowExp.legend.${line.key}`)}</span>
          </li>
        ))}
      </ul>

      <table className="flow-outcomes__table">
        <thead>
          <tr>
            <th scope="col">
              <RichText text={axis} />
            </th>
            <th scope="col">{t('flowExp.col.runs')}</th>
            <th scope="col">{t('flowExp.col.found')}</th>
            <th scope="col">{t('flowExp.col.stuck')}</th>
            <th scope="col">{t('flowExp.col.limit')}</th>
            <th scope="col">{t('flowExp.col.steps')}</th>
            <th scope="col">{t('flowExp.col.missed')}</th>
            <th scope="col">{t('flowExp.col.noPlan')}</th>
            <th scope="col">{t('flowExp.col.unknown')}</th>
            <th scope="col">{t('flowExp.col.missRate')}</th>
          </tr>
        </thead>
        <tbody>
          {outcomes.map((o) => (
            <tr key={o.x}>
              <th scope="row">{formatNumber(o.x, xDigits(o.x))}</th>
              <td>{formatNumber(o.runs)}</td>
              <td>{formatNumber(o.found)}</td>
              <td>{formatNumber(o.stuck)}</td>
              <td>{formatNumber(o.limit)}</td>
              <td>{Number.isNaN(o.medianIterations) ? '—' : formatNumber(o.medianIterations, Number.isInteger(o.medianIterations) ? 0 : 1)}</td>
              <td className={o.stuckSolvable ? 'flow-outcomes__missed' : undefined}>{formatNumber(o.stuckSolvable)}</td>
              <td>{formatNumber(o.stuckUnsolvable)}</td>
              <td>{formatNumber(o.stuckUnknown)}</td>
              <td>
                {o.found + o.stuckSolvable === 0
                  ? '—'
                  : t('flowExp.missRateCell', {
                      missed: formatNumber(o.stuckSolvable),
                      solvable: formatNumber(o.found + o.stuckSolvable),
                    })}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="flow-outcomes__summary">
        <RichText
          text={t('flowExp.summary', {
            stuck: formatNumber(totals.stuck),
            runs: formatNumber(totals.runs),
            solvable: formatNumber(totals.solvable),
            unsolvable: formatNumber(totals.unsolvable),
            unknown: formatNumber(totals.unknown),
          })}
        />{' '}
        {knownSolvable > 0 && (
          <RichText
            text={t('flowExp.missRate', {
              missed: formatNumber(totals.solvable),
              solvable: formatNumber(knownSolvable),
              percent: percent(totals.solvable, knownSolvable),
            })}
          />
        )}
      </p>
      <p className="note">{t('flowExp.howCounted')}</p>
    </div>
  )
}
