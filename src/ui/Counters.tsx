import { useI18n } from '../i18n'
import { formatDuration } from './formatDuration'
import { LogRuler } from './LogRuler'
import { math } from './notation'
import { MathInline, RichText } from './RichText'

export type ResultLabel = 'found' | 'none' | 'limit' | 'stuck' | null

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
  /** Division counters, only for algorithms that emit splits. */
  division?: { splits: number; largestGroup: number; depth: number } | null
  /** Translated rich text explaining the gain of the latest split, or null. */
  gain?: string | null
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
          <dd>{formatNumber(props.undos)}</dd>
        </div>
        <div className="counters__steps">
          <dt>{t('counters.steps')}</dt>
          <dd>{formatNumber(props.steps)}</dd>
        </div>
        <div>
          <dt>{t('counters.time')}</dt>
          <dd>{formatDuration(props.elapsedMs, formatNumber)}</dd>
        </div>
      </dl>
      {props.division && (
        <dl className="counters__division">
          <div>
            <dt>{t('counters.splits')}</dt>
            <dd>{formatNumber(props.division.splits)}</dd>
          </div>
          <div>
            <dt>{t('counters.largestGroup')}</dt>
            <dd>{formatNumber(props.division.largestGroup)}</dd>
          </div>
          <div>
            <dt>{t('counters.depth')}</dt>
            <dd>{formatNumber(props.division.depth)}</dd>
          </div>
        </dl>
      )}
      {props.gain && (
        <p className="gain">
          <RichText text={props.gain} />
        </p>
      )}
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
          <MathInline
            tex={`k^n = ${props.k}^${props.guests} ${props.searchSpace.toString().length > 12 ? '≈' : '='} ${props.formatBig(
              props.searchSpace,
            )}`}
          />
        </strong>
        <span className="note">
          <RichText
            text={t('counters.everyPlan', { notation: math(props.everyPlanNotation), kind: t('bigO.exponential') })}
          />
        </span>
      </div>
    </aside>
  )
}

/** "bound O(n + m) = 40 + 94 = 134" or "worst case O(kⁿ) = 3⁴⁰ ≈ 1.22 × 10¹⁹", over the log ruler. */
function Bound({ bound, steps, formatBig }: { bound: BoundDisplay; steps: number; formatBig: (v: bigint) => string }) {
  const { t } = useI18n()
  if (bound.notation === null) {
    return <p className="bound">{t('bigO.noProvenBound')}</p>
  }
  const valueText = formatBig(bound.value)
  const approximate = bound.value.toString().length > 12
  return (
    <div className="bound">
      <p className="bound__formula">
        <span className="bound__label">{t(bound.kind === 'polynomial' ? 'counters.bound' : 'counters.worstCase')}</span>{' '}
        <MathInline
          tex={`${bound.notation}${bound.expression !== bound.value.toString() ? ` = ${bound.expression}` : ''} ${
            approximate ? '≈' : '='
          } ${valueText}`}
        />
      </p>
      <LogRuler steps={steps} bound={bound.value} />
    </div>
  )
}
