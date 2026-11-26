import { useI18n } from '../i18n'
import { formatDuration } from './formatDuration'

export type ResultLabel = 'found' | 'none' | 'limit' | null

export interface BoundDisplay {
  kind: 'polynomial' | 'exponential'
  /** Big-O notation, or null when the method has no proven bound. */
  notation: string | null
  /** The expression with this wedding's numbers, e.g. "40 + 94" or "3^40". */
  expression: string
  value: bigint
}

interface CountersProps {
  guests: number
  seated: number
  seatings: number
  undos: number
  steps: number
  elapsedMs: number
  result: ResultLabel
  k: number
  searchSpace: bigint
  /** Big-O of trying every plan, e.g. "O(k^n)". */
  everyPlanNotation: string
  bound: BoundDisplay
  /** Shown in red when an algorithm's answer fails the independent check. */
  error: string | null
  formatBig: (value: bigint) => string
}

export function Counters(props: CountersProps) {
  const { t, formatNumber } = useI18n()
  return (
    <aside className="panel counters" aria-label={t('counters.title')}>
      <h2>{t('counters.title')}</h2>
      <dl>
        <div>
          <dt>{t('counters.seatedNow')}</dt>
          <dd>
            {formatNumber(props.seated)} / {formatNumber(props.guests)}
          </dd>
        </div>
        <div>
          <dt>{t('counters.seatings')}</dt>
          <dd>{formatNumber(props.seatings)}</dd>
        </div>
        <div>
          <dt>{t('counters.undos')}</dt>
          <dd className={props.undos > 0 ? 'warn' : ''}>{formatNumber(props.undos)}</dd>
        </div>
        <div>
          <dt>{t('counters.steps')}</dt>
          <dd>{formatNumber(props.steps)}</dd>
        </div>
        <div>
          <dt>{t('counters.time')}</dt>
          <dd>{formatDuration(props.elapsedMs, formatNumber)}</dd>
        </div>
      </dl>
      <Bound bound={props.bound} steps={props.steps} formatBig={props.formatBig} />
      <p className={`result result--${props.result ?? 'pending'}`} role="status">
        {props.result ? t(`result.${props.result}`) : t('counters.noResult')}
      </p>
      {props.error && (
        <p className="error" role="alert">
          {props.error}
        </p>
      )}
      <div className="search-space">
        <span>{t('counters.possiblePlans')}</span>
        <strong>
          {props.k}
          <sup>{props.guests}</sup> = {props.formatBig(props.searchSpace)}
        </strong>
        <span className="note">
          {t('counters.everyPlan', { notation: props.everyPlanNotation, kind: t('bigO.exponential') })}
        </span>
      </div>
    </aside>
  )
}

/** "bound O(n + m) = 40 + 94 = 134" with a bar, or "worst case O(k^n) = 3^40 ≈ 1.22 × 10^19". */
function Bound({ bound, steps, formatBig }: { bound: BoundDisplay; steps: number; formatBig: (v: bigint) => string }) {
  const { t } = useI18n()
  if (bound.notation === null) {
    return <div className="bound">{t('bigO.noProvenBound')}</div>
  }
  const valueText = formatBig(bound.value)
  const approximate = bound.value.toString().length > 12
  const ratio = bound.kind === 'polynomial' && bound.value > 0n ? steps / Number(bound.value) : null
  return (
    <div className="bound">
      <span>
        {t(bound.kind === 'polynomial' ? 'counters.bound' : 'counters.worstCase')} <code>{bound.notation}</code>
        {bound.expression !== bound.value.toString() && <> = {bound.expression}</>} {approximate ? '≈' : '='}{' '}
        {valueText}
      </span>
      {ratio !== null && (
        <div
          className="bound__bar"
          role="meter"
          aria-label={t('counters.boundBar')}
          aria-valuemin={0}
          aria-valuemax={1}
          aria-valuenow={Math.min(1, ratio)}
        >
          <div style={{ width: `${Math.min(100, ratio * 100)}%` }} />
        </div>
      )}
    </div>
  )
}
