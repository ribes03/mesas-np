import type { HardnessPeak } from '../experiment/runExperiment'
import { useI18n } from '../i18n'
import { RichText } from './RichText'
import { xDigits } from './xDigits'

export interface PeakRow {
  key: string
  label: string
  peak: HardnessPeak
}

/** The peaks of an earlier difficulty sweep at another n, to see how the peak sharpens. */
export interface EarlierPeaks {
  n: number
  peaks: Map<string, HardnessPeak>
}

interface PeakSummaryProps {
  rows: PeakRow[]
  n: number
  earlier: EarlierPeaks | null
}

/**
 * Where each exact method finds the weddings hardest in the difficulty sweep (the average degree
 * with the highest median), how steep the climb is on each side, and the same for an earlier
 * sweep at another n.
 */
export function PeakSummary({ rows, n, earlier }: PeakSummaryProps) {
  const { t, formatNumber } = useI18n()
  if (rows.length === 0) return null
  const d = (v: number) => formatNumber(v, xDigits(v))
  const ratio = (r: { ratio: number; lowerBound: boolean }) =>
    `${r.lowerBound ? '≥ ' : ''}${formatNumber(r.ratio, r.ratio < 10 ? 1 : 0)}`
  const describe = (series: string, p: HardnessPeak, at: number) => {
    const where = p.capped
      ? t('peak.where.capped', { from: d(p.capped.from), to: d(p.capped.to) })
      : t('peak.where.at', { d: d(p.peak), median: formatNumber(p.median, 0) })
    const sides = [
      p.left ? t('peak.left', { ratio: ratio(p.left), d: d(p.left.d) }) : null,
      p.right ? t('peak.right', { ratio: ratio(p.right), d: d(p.right.d) }) : null,
    ].filter(Boolean)
    return t('peak.line', { series, n: at, where, sides: sides.length ? `; ${sides.join(', ')}` : '' })
  }
  const lines = rows.map((r) => describe(r.label, r.peak, n))
  const before = earlier
    ? rows.flatMap((r) => {
        const p = earlier.peaks.get(r.key)
        return p ? [describe(r.label, p, earlier.n)] : []
      })
    : []
  const peaks = rows.filter((r) => !r.peak.capped).map((r) => r.peak.peak)
  const suggestion = peaks.length ? peaks.sort((a, b) => a - b)[Math.floor(peaks.length / 2)] : null

  return (
    <div className="stress-summary">
      <h3>
        <RichText text={t('peak.title', { n })} />
      </h3>
      <ul className="fits fits--wall">
        {lines.map((line) => (
          <li key={line}>
            <span>
              <RichText text={line} />
            </span>
          </li>
        ))}
      </ul>
      <p className="note">
        <RichText text={t('peak.how')} />
      </p>
      {before.length > 0 && earlier && (
        <>
          <h4>
            <RichText text={t('peak.compareTitle', { before: earlier.n, after: n })} />
          </h4>
          <ul className="fits fits--wall">
            {before.map((line) => (
              <li key={line}>
                <span>
                  <RichText text={line} />
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      {suggestion !== null && (
        <p className="note">
          <RichText text={t('peak.next', { d: d(suggestion) })} />
        </p>
      )}
    </div>
  )
}
