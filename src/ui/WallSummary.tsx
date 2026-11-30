import { wallShift } from '../experiment/fit'
import type { Wall } from '../experiment/runExperiment'
import { useI18n } from '../i18n'
import { RichText } from './RichText'

export interface WallRow {
  key: string
  label: string
  color: string
  wall: Wall
  /** Fitted base b below the wall, with its range; null for linear fits or no fit. */
  fit: { b: number; from: number; to: number } | null
  /** Not run above this many guests; null when uncapped. */
  maxGuests: number | null
}

/** The walls of an earlier run that differed only in its step limit. */
export interface EarlierWalls {
  stepLimit: number
  walls: Map<string, Wall>
}

interface WallSummaryProps {
  rows: WallRow[]
  stepLimit: number
  maxN: number
  earlier: EarlierWalls | null
}

/** How far each method gets: the larger, the further it reaches before the wall. */
function reach(w: Wall): number {
  if (w.wall === null) return (w.lastMeasured ?? 0) + 0.5 // no wall seen: at least this far
  return w.finishesUpTo ?? 0
}

/**
 * The wall, stated plainly: for each step-based method, up to which n its median run finishes at
 * this step limit, side by side, with what a 10× larger limit would buy if the fit held, and the
 * measured shift when an earlier run used another limit.
 */
export function WallSummary({ rows, stepLimit, maxN, earlier }: WallSummaryProps) {
  const { t, formatNumber } = useI18n()
  if (rows.length === 0) return null
  const sorted = [...rows].sort((a, b) => reach(b.wall) - reach(a.wall))
  const limit = formatNumber(stepLimit)
  const where = (w: Wall) =>
    w.wall !== null ? t('wall.at', { n: w.wall }) : t('wall.beyond', { n: w.lastMeasured ?? maxN })

  const lines = sorted.flatMap((r) => {
    const w = r.wall
    const out: string[] = []
    if (w.wall !== null && w.finishesUpTo !== null) {
      out.push(t('wall.line', { series: r.label, upTo: w.finishesUpTo, wall: w.wall }))
    } else if (w.wall !== null) {
      out.push(t('wall.lineFromStart', { series: r.label, wall: w.wall }))
    } else if (w.lastMeasured !== null) {
      out.push(t('wall.lineNone', { series: r.label, max: w.lastMeasured }))
    }
    if (r.maxGuests !== null && maxN > r.maxGuests) out.push(t('wall.notRunAbove', { series: r.label, max: r.maxGuests }))
    return out
  })

  const comparisons = earlier
    ? sorted.flatMap((r) => {
        const before = earlier.walls.get(r.key)
        // Nothing to compare when neither run saw a wall.
        if (!before || (before.wall === null && r.wall.wall === null)) return []
        const ratio = stepLimit / earlier.stepLimit
        const shift = before.wall !== null && r.wall.wall !== null ? r.wall.wall - before.wall : null
        return [
          t(shift === null ? 'wall.compareOpen' : 'wall.compare', {
            series: r.label,
            before: formatNumber(earlier.stepLimit),
            beforeWall: where(before),
            after: limit,
            afterWall: where(r.wall),
            ratio: formatNumber(ratio, Number.isInteger(ratio) ? 0 : 2),
            shift: shift === null ? '' : formatNumber(shift),
          }),
        ]
      })
    : []

  return (
    <div className="stress-summary">
      <h3>{t('wall.title', { limit })}</h3>
      <p className="note note--warning">
        <RichText text={t('wall.notProof')} />
      </p>
      <ul className="fits fits--wall">
        {lines.map((line) => (
          <li key={line}>
            <span>
              <RichText text={line} />
            </span>
          </li>
        ))}
      </ul>
      <table className="stress-table">
        <caption>{t('wall.tableCaption', { limit })}</caption>
        <thead>
          <tr>
            <th scope="col">{t('wall.col.method')}</th>
            <th scope="col">
              <RichText text={t('wall.col.upTo')} />
            </th>
            <th scope="col">
              <RichText text={t('wall.col.wall')} />
            </th>
            <th scope="col">
              <RichText text={t('wall.col.b')} />
            </th>
            <th scope="col">
              <RichText text={t('wall.col.tenfold')} />
            </th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((r) => {
            const shift = r.fit ? wallShift(r.fit.b) : NaN
            return (
              <tr key={r.key}>
                <th scope="row">
                  <span className="legend__swatch" style={{ background: r.color }} />
                  <RichText text={r.label} />
                </th>
                <td>
                  {r.wall.wall === null
                    ? t('wall.cell.atLeast', { n: r.wall.lastMeasured ?? '—' })
                    : r.wall.finishesUpTo === null
                      ? '—'
                      : formatNumber(r.wall.finishesUpTo)}
                </td>
                <td>{r.wall.wall === null ? '—' : formatNumber(r.wall.wall)}</td>
                <td>
                  {r.fit ? (
                    <RichText
                      text={t('wall.cell.b', { b: formatNumber(r.fit.b, 2), from: r.fit.from, to: r.fit.to })}
                    />
                  ) : (
                    '—'
                  )}
                </td>
                <td>{Number.isFinite(shift) ? t('wall.cell.tenfold', { dn: formatNumber(shift, shift < 10 ? 1 : 0) }) : '—'}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="note">
        <RichText text={t('wall.tenfoldNote')} />
      </p>
      {comparisons.length > 0 && (
        <>
          <h4>{t('wall.compareTitle')}</h4>
          <ul className="fits fits--wall">
            {comparisons.map((line) => (
              <li key={line}>
                <span>
                  <RichText text={line} />
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
