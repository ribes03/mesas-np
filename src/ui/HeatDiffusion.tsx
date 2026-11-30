import { useI18n } from '../i18n'
import { RichText } from './RichText'

/** Numbers the heat controls show, computed by the app from the spectrum. */
export interface HeatStats {
  /** Name of the guest holding the unit of heat at t = 0, or null before a click. */
  sourceName: string | null
  t: number
  /** Total heat in the hall (stays 1). */
  total: number
  /** Guests in the source's connected component, and in the whole wedding. */
  componentSize: number
  guests: number
  /** Smallest and largest heat inside the component, in percent of the unit. */
  minPercent: number
  maxPercent: number
  /** Guests whose sign of (heat − 1/|C|) matches the component's Fiedler cut, up to swapping sides. */
  agreement: number | null
  /** Guests of the component on either side of its cut (the ones the agreement is counted over). */
  agreementOf: number
}

interface HeatDiffusionProps {
  stats: HeatStats
  /** Slider position 0..1 (t grows with its square, so early fast changes get room). */
  position: number
  playing: boolean
  onPosition: (position: number) => void
  onPlay: () => void
  onPause: () => void
  onRestart: () => void
}

/** Heat diffusion e^(−tL) on the feud graph: controls, readouts and the caption. */
export function HeatDiffusion({ stats, position, playing, onPosition, onPlay, onPause, onRestart }: HeatDiffusionProps) {
  const { t, formatNumber } = useI18n()
  const percent = (x: number) => formatNumber(x, x < 10 ? 2 : 1)
  return (
    <div className="spectral__heat">
      <p>
        <RichText text={t('heat.model')} />
      </p>
      {stats.sourceName === null ? (
        <p className="note note--info">{t('heat.clickPrompt')}</p>
      ) : (
        <>
          <div className="heat__controls">
            <button type="button" onClick={playing ? onPause : onPlay}>
              {playing ? t('heat.pause') : t('heat.play')}
            </button>
            <button type="button" onClick={onRestart} disabled={position === 0 && !playing}>
              {t('heat.restart')}
            </button>
            <label className="heat__time">
              <span>
                <RichText text={t('heat.time', { t: formatNumber(stats.t, 3) })} />
              </span>
              <input
                type="range"
                min={0}
                max={1000}
                value={Math.round(position * 1000)}
                aria-label={t('heat.timeLabel')}
                onChange={(e) => onPosition(Number(e.target.value) / 1000)}
              />
            </label>
          </div>
          <ul className="heat__facts">
            <li>
              <RichText
                text={t('heat.source', {
                  name: stats.sourceName,
                  total: formatNumber(stats.total, 3),
                })}
              />
            </li>
            <li>
              <RichText
                text={
                  stats.componentSize < stats.guests
                    ? t('heat.componentPart', {
                        size: formatNumber(stats.componentSize),
                        equilibrium: percent(100 / stats.componentSize),
                        others: formatNumber(stats.guests - stats.componentSize),
                      })
                    : t('heat.componentWhole', {
                        size: formatNumber(stats.componentSize),
                        equilibrium: percent(100 / stats.componentSize),
                      })
                }
              />
            </li>
            <li>
              <RichText
                text={t('heat.range', { min: percent(stats.minPercent), max: percent(stats.maxPercent) })}
              />
            </li>
            {stats.agreement !== null && (
              <li>
                <RichText
                  text={t('heat.fiedler', {
                    agree: formatNumber(stats.agreement),
                    of: formatNumber(stats.agreementOf),
                  })}
                />
              </li>
            )}
          </ul>
        </>
      )}
      <p className="spectral__caveat">
        <RichText text={t('heat.caption')} />
      </p>
    </div>
  )
}
