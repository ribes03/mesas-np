import type { ExperimentConfig, NegativeChecks } from '../experiment/runExperiment'
import { negativeCheckerFor } from '../experiment/runExperiment'
import { useI18n } from '../i18n'
import { caseLink } from '../experiment/caseLink'
import { MAX_GUESTS } from '../model/urlState'
import { RichText } from './RichText'
import { xDigits } from './xDigits'

export interface NegativeCheckRow {
  key: string
  label: string
  /** Index into config.series. */
  series: number
  checks: NegativeChecks
}

interface NegativeCheckSummaryProps {
  rows: NegativeCheckRow[]
  config: ExperimentConfig
  /** Display name of an algorithm id (for the checker). */
  nameOf: (algorithmId: string, heuristic: boolean) => string
}

/**
 * How the "no seating plan exists" verdicts held up: each was re-run with an exact method that
 * shares no search code with the one that gave it. A disagreement is shown as an error, with a
 * link that opens the wedding in the hall when it is small enough.
 */
export function NegativeCheckSummary({ rows, config, nameOf }: NegativeCheckSummaryProps) {
  const { t, formatNumber, language } = useI18n()
  const shown = rows.filter((r) => r.checks.negatives > 0)
  if (shown.length === 0) return null
  const total = shown.reduce(
    (acc, r) => ({
      negatives: acc.negatives + r.checks.negatives,
      confirmed: acc.confirmed + r.checks.confirmed,
      unchecked: acc.unchecked + r.checks.unchecked,
      disagreements: acc.disagreements + r.checks.disagreements.length,
    }),
    { negatives: 0, confirmed: 0, unchecked: 0, disagreements: 0 },
  )

  return (
    <div className="stress-summary">
      <h3>{t('negative.title')}</h3>
      <p>
        <RichText
          text={t('negative.summary', {
            negatives: formatNumber(total.negatives),
            confirmed: formatNumber(total.confirmed),
            unchecked: formatNumber(total.unchecked),
            disagreements: formatNumber(total.disagreements),
          })}
        />
      </p>
      {total.disagreements > 0 && (
        <div className="error" role="alert">
          <p>
            <RichText text={t('negative.disagreeIntro')} />
          </p>
          <ul>
            {shown.flatMap((r) =>
              r.checks.disagreements.map((row) => {
                const checker = negativeCheckerFor(config.series[r.series].algorithmId)
                const s = config.series[r.series]
                const href = caseLink({
                  n: row.n,
                  seed: row.seed,
                  degree: row.degree,
                  structure: config.structure,
                  k: s.k,
                  algorithmId: s.algorithmId,
                  heuristic: Boolean(s.heuristic ?? config.heuristic),
                  stepLimit: config.stepLimit,
                  lang: language,
                })
                return (
                  <li key={`${r.key}-${row.n}-${row.degree}-${row.seed}`}>
                    <RichText
                      text={t('negative.disagreeCase', {
                        series: r.label,
                        n: row.n,
                        seed: row.seed,
                        d: formatNumber(row.degree, xDigits(row.degree)),
                        checker: nameOf(checker.algorithmId, checker.heuristic),
                      })}
                    />{' '}
                    {href ? (
                      <a href={href}>{t('negative.openCase')}</a>
                    ) : (
                      <span>{t('negative.tooLarge', { max: MAX_GUESTS })}</span>
                    )}
                  </li>
                )
              }),
            )}
          </ul>
        </div>
      )}
      <table className="stress-table">
        <thead>
          <tr>
            <th scope="col">{t('wall.col.method')}</th>
            <th scope="col">{t('negative.col.checker')}</th>
            <th scope="col">{t('negative.col.negatives')}</th>
            <th scope="col">{t('negative.col.confirmed')}</th>
            <th scope="col">{t('negative.col.unchecked')}</th>
            <th scope="col">{t('negative.col.disagree')}</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((r) => {
            const checker = negativeCheckerFor(config.series[r.series].algorithmId)
            return (
              <tr key={r.key}>
                <th scope="row">
                  <RichText text={r.label} />
                </th>
                <td>{nameOf(checker.algorithmId, checker.heuristic)}</td>
                <td>{formatNumber(r.checks.negatives)}</td>
                <td>{formatNumber(r.checks.confirmed)}</td>
                <td>{formatNumber(r.checks.unchecked)}</td>
                <td className={r.checks.disagreements.length ? 'stress-table__bad' : undefined}>
                  {formatNumber(r.checks.disagreements.length)}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="note">
        <RichText text={t('negative.how')} />
      </p>
    </div>
  )
}
