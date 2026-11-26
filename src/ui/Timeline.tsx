import { useI18n } from '../i18n'

interface TimelineProps {
  position: number
  min: number
  max: number
  /** True when the algorithm has finished, so `max` is final. */
  complete: boolean
  truncated: boolean
  capacity: number
  disabled: boolean
  onSeek: (position: number) => void
}

/** Slider over the event log: drag to go back and forth through the search. */
export function Timeline(props: TimelineProps) {
  const { t, formatNumber } = useI18n()
  const position = { position: formatNumber(props.position), total: formatNumber(props.max) }
  return (
    <section className="panel timeline" aria-label={t('timeline.title')}>
      <div className="timeline__head">
        <h2>{t('timeline.title')}</h2>
        <span>{t(props.complete ? 'timeline.position' : 'timeline.positionSoFar', position)}</span>
      </div>
      <input
        type="range"
        aria-label={t('timeline.slider')}
        min={props.min}
        max={Math.max(props.max, props.min)}
        value={props.position}
        disabled={props.disabled || props.max === 0}
        onChange={(e) => props.onSeek(Number(e.target.value))}
      />
      {props.truncated && (
        <p className="note">
          {t('timeline.truncated', { capacity: formatNumber(props.capacity), first: formatNumber(props.min) })}
        </p>
      )}
    </section>
  )
}
