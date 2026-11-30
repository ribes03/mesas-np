import type { ReactNode } from 'react'
import { useI18n } from '../i18n'
import { HALL_COLORS, type HallColor } from '../model/urlState'
import { RichText } from './RichText'

/** What the panel shows, computed by the app from the wedding's spectrum. */
export interface SpectralSummary {
  guests: number
  /** Multiplicity of the Laplacian eigenvalue 0 = connected components. */
  components: number
  fiedlerValue: number | null
  adjacencyMax: number
  adjacencyMin: number
  /** 1 + λ_max / (−λ_min), or null with no feuds. */
  hoffmanRaw: number | null
  hoffman: number
  /** True minimum number of tables, or null when it could not be settled within the budget. */
  chromatic: number | null
  sweeps: number
  rotations: number
  /** Guests on each side of the Fiedler cut and feuds crossing it. */
  cut: { minus: number; plus: number; zero: number; crossing: number } | null
}

interface SpectralPanelProps {
  open: boolean
  onToggle: (open: boolean) => void
  summary: SpectralSummary | null
  /** The guest limit, when this wedding is too large for the spectral tools; null otherwise. */
  tooLarge?: number | null
  k: number
  colouring: HallColor
  onColouring: (colouring: HallColor) => void
  /** Hall colourings are ignored in manual mode (the tables must stay visible). */
  manualMode: boolean
  /** The heat-diffusion controls, shown when colouring by heat. */
  heat?: ReactNode
}

/**
 * Spectral view: polynomial-time facts read off the Laplacian and adjacency spectra, and a
 * switch to colour the hall by the Fiedler cut (or by heat). Bounds and hints, not answers.
 */
export function SpectralPanel({
  open,
  onToggle,
  summary,
  tooLarge = null,
  k,
  colouring,
  onColouring,
  manualMode,
  heat,
}: SpectralPanelProps) {
  const { t, formatNumber } = useI18n()
  const decimal = (x: number) => formatNumber(Math.abs(x) < 5e-4 ? 0 : x, 3)
  return (
    <details className="panel spectral" open={open} onToggle={(e) => onToggle(e.currentTarget.open)}>
      <summary>
        <h2>{t('spectral.title')}</h2>
      </summary>
      {open && tooLarge !== null && (
        <p className="note">{t('spectral.tooLarge', { limit: formatNumber(tooLarge) })}</p>
      )}
      {open && summary && (
        <>
          <dl className="spectral__facts">
            <div>
              <dt>{t('spectral.components')}</dt>
              <dd>
                <RichText
                  text={t('spectral.componentsValue', { count: formatNumber(summary.components) })}
                />
              </dd>
            </div>
            <div>
              <dt>{t('spectral.fiedler')}</dt>
              <dd>
                {summary.fiedlerValue === null ? (
                  '—'
                ) : (
                  <RichText
                    text={t(summary.fiedlerValue < 5e-4 ? 'spectral.fiedlerZero' : 'spectral.fiedlerValue', {
                      value: decimal(summary.fiedlerValue),
                    })}
                  />
                )}
              </dd>
            </div>
            <div>
              <dt>{t('spectral.hoffman')}</dt>
              <dd>
                <RichText
                  text={
                    summary.hoffmanRaw === null
                      ? t('spectral.hoffmanNoFeuds', { bound: formatNumber(summary.hoffman) })
                      : t('spectral.hoffmanValue', {
                          top: decimal(summary.adjacencyMax),
                          bottom: decimal(-summary.adjacencyMin),
                          raw: decimal(summary.hoffmanRaw),
                          bound: formatNumber(summary.hoffman),
                        })
                  }
                />
              </dd>
            </div>
            <div>
              <dt>{t('spectral.tables')}</dt>
              <dd>
                <RichText
                  text={
                    summary.chromatic === null
                      ? t('spectral.tablesUnknown', { k })
                      : t('spectral.tablesKnown', { k, chromatic: formatNumber(summary.chromatic) })
                  }
                />
              </dd>
            </div>
          </dl>
          <p className="spectral__verdict">
            <RichText text={verdict(summary, k, t, formatNumber)} />
          </p>
          <p className="note">
            <RichText
              text={t('spectral.cost', {
                sweeps: formatNumber(summary.sweeps),
                rotations: formatNumber(summary.rotations),
              })}
            />
          </p>

          <div className="field spectral__colouring">
            <span>{t('spectral.colourBy')}</span>
            <div className="segmented" role="radiogroup" aria-label={t('spectral.colourBy')}>
              {HALL_COLORS.filter((c) => c !== 'heat' || heat !== undefined).map((c) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={colouring === c}
                  className={colouring === c ? 'active' : ''}
                  disabled={manualMode}
                  onClick={() => onColouring(c)}
                >
                  {t(`spectral.colour.${c}`)}
                </button>
              ))}
            </div>
            {manualMode && <p className="note">{t('spectral.manualNote')}</p>}
          </div>
          {colouring === 'cut' && !manualMode && summary.cut && (
            <p className="spectral__cut">
              <span className="swatch swatch--minus" aria-hidden="true">
                −
              </span>{' '}
              <span className="swatch swatch--plus" aria-hidden="true">
                +
              </span>{' '}
              <RichText
                text={t('spectral.cutSummary', {
                  minus: formatNumber(summary.cut.minus),
                  plus: formatNumber(summary.cut.plus),
                  crossing: formatNumber(summary.cut.crossing),
                })}
              />
              {summary.cut.zero > 0 && <> {t('spectral.cutZero', { count: formatNumber(summary.cut.zero) })}</>}
              {summary.components > 1 && <> {t('spectral.cutDisconnected')}</>}
            </p>
          )}
          {colouring === 'heat' && !manualMode && heat}

          <p className="spectral__caveat">
            <RichText text={t('spectral.caveat')} />
          </p>
          <details className="spectral__theta">
            <summary>
              <RichText text={t('spectral.thetaTitle')} />
            </summary>
            <p>
              <RichText text={t('spectral.thetaBody')} />
            </p>
          </details>
        </>
      )}
    </details>
  )
}

/** One line on what the bound says here: proves k is too few, tight, or loose. */
function verdict(
  summary: SpectralSummary,
  k: number,
  t: (key: string, params?: Record<string, string | number>) => string,
  formatNumber: (value: number) => string,
): string {
  if (summary.hoffman > k) return t('spectral.verdictTooFew', { k, bound: formatNumber(summary.hoffman) })
  if (summary.chromatic === null) return t('spectral.verdictUnknown', { bound: formatNumber(summary.hoffman) })
  if (summary.chromatic === summary.hoffman) return t('spectral.verdictTight', { bound: formatNumber(summary.hoffman) })
  return t('spectral.verdictLoose', {
    bound: formatNumber(summary.hoffman),
    chromatic: formatNumber(summary.chromatic),
  })
}
