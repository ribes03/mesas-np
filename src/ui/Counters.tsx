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
  /** Gradient flow: energy, conflicts of the hard plan, integration steps, whether it stopped. */
  flow?: { energy: number | null; conflicts: number | null; iterations: number; state: 'moving' | 'converged' | 'found' | 'limit' } | null
  showDistributions?: boolean
  onShowDistributions?: (on: boolean) => void
  /** Open the heat diffusion of the spectral view (the other continuous tool). */
  onOpenHeat?: () => void
  /** Re-run this wedding with an exact method (offered when the result is stuck). */
  onCrossCheck?: () => void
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
      {props.flow && (
        <div className="flow">
          <dl className="counters__division">
            <div>
              <dt>
                <RichText text={t('flow.energy')} />
              </dt>
              <dd>{props.flow.energy === null ? '—' : formatNumber(props.flow.energy, 4)}</dd>
            </div>
            <div>
              <dt>{t('flow.conflicts')}</dt>
              <dd>{props.flow.conflicts === null ? '—' : formatNumber(props.flow.conflicts)}</dd>
            </div>
            <div>
              <dt>{t('flow.iterations')}</dt>
              <dd>{formatNumber(props.flow.iterations)}</dd>
            </div>
            <div>
              <dt>{t('flow.state')}</dt>
              <dd>{t(`flow.${props.flow.state}`)}</dd>
            </div>
          </dl>
          <label className="check">
            <input
              type="checkbox"
              checked={props.showDistributions ?? true}
              onChange={(e) => props.onShowDistributions?.(e.target.checked)}
            />
            <span>{t('flow.showDistributions')}</span>
          </label>
          <p className="gain">
            <RichText text={t('flow.caption')} />{' '}
            <button type="button" className="link-button" onClick={props.onOpenHeat}>
              {t('flow.openHeat')}
            </button>
          </p>
        </div>
      )}
      <Bound bound={props.bound} steps={props.steps} formatBig={props.formatBig} />
      <p className={`result result--${props.result ?? 'pending'}`} role="status">
        {props.result ? t(`result.${props.result}`) : t('counters.noResult')}
      </p>
      {props.result === 'stuck' && (
        <p className="note note--warning" role="note">
          <RichText text={t('flow.stuckNote')} />{' '}
          {props.onCrossCheck && (
            <button type="button" className="link-button" onClick={props.onCrossCheck}>
              {t('flow.crossCheck')}
            </button>
          )}
        </p>
      )}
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
