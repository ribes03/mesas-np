import { memo } from 'react'
import { useI18n } from '../i18n'
import type { Feud, SeatingPlan, Wedding } from '../model/types'
import { displayGuestName } from './guestName'
import { RichText } from './RichText'
import { tableColor, tableTextColor } from './tableColors'

interface HallProps {
  wedding: Wedding
  plan: SeatingPlan
  /** Guest touched by the last event, drawn with a ring. */
  activeGuest?: number | null
  /** Feud reported by the last `conflict` event. */
  conflict?: Feud | null
  /** In manual mode guests are clickable. */
  onGuestClick?: (guest: number) => void
  overlay?: string | null
}

const SIZE = 640
const CENTER = SIZE / 2

/** The wedding as a graph: guests on a circle, feuds as lines, fill colour = table. */
function HallView({ wedding, plan, activeGuest = null, conflict = null, onGuestClick, overlay }: HallProps) {
  const { t, formatNumber } = useI18n()
  const n = wedding.guests.length
  const names = wedding.guests.map((g) => displayGuestName(g.name, t))
  const showNames = n <= 80
  // Leave room outside the ring for the longest name.
  const longestName = showNames ? Math.max(0, ...names.map((name) => name.length)) : 0
  const fontSize = n <= 24 ? 13 : n <= 40 ? 11 : 9
  const ringRadius = CENTER - 34 - longestName * fontSize * 0.6
  // Horizontal names need about their width of arc each; past that, set them radially.
  const arcPerGuest = (2 * Math.PI * ringRadius) / Math.max(n, 1)
  const radialNames = showNames && arcPerGuest < longestName * fontSize * 0.55 + 8
  const nodeRadius = Math.max(4, Math.min(22, ((Math.PI * ringRadius) / Math.max(n, 1)) * 0.75))

  const positions = wedding.guests.map((_, i) => {
    const angle = (2 * Math.PI * i) / Math.max(n, 1) - Math.PI / 2
    return { x: CENTER + ringRadius * Math.cos(angle), y: CENTER + ringRadius * Math.sin(angle), angle }
  })

  const isLastConflict = (f: Feud) => conflict !== null && f.a === conflict.a && f.b === conflict.b
  const clash = (f: Feud) => plan[f.a] !== 0 && plan[f.a] === plan[f.b]

  return (
    <figure className="hall">
      <svg
        className={n > 16 ? 'hall__svg hall__svg--crowded' : 'hall__svg'}
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        role="img"
        aria-label={t('hall.label', { guests: formatNumber(n), feuds: formatNumber(wedding.feuds.length) })}
      >
        <g className="feuds">
          {wedding.feuds.map((f) => {
            const p = positions[f.a]
            const q = positions[f.b]
            return (
              <line
                key={`${f.a}-${f.b}`}
                x1={p.x}
                y1={p.y}
                x2={q.x}
                y2={q.y}
                className={clash(f) ? 'feud feud--clash' : 'feud'}
                strokeDasharray={isLastConflict(f) ? '6 4' : undefined}
              />
            )
          })}
        </g>
        <g className="guests">
          {wedding.guests.map((guest, i) => {
            const { x, y, angle } = positions[i]
            const table = plan[i]
            // Clear of the current-guest ring (nodeRadius + 5) so names never touch it.
            const labelRadius = nodeRadius + 11
            const cos = Math.cos(angle)
            const lx = x + labelRadius * cos
            const ly = y + labelRadius * Math.sin(angle)
            // Crowded halls set names along the radius, like the figures on a dial, so each name
            // needs one line of height around the circle instead of its whole width. On the left
            // half the text is turned half a turn so it never reads upside down.
            const degrees = (angle * 180) / Math.PI
            const leftHalf = cos < 0
            const anchor = radialNames
              ? leftHalf
                ? 'end'
                : 'start'
              : cos > 0.3
                ? 'start'
                : cos < -0.3
                  ? 'end'
                  : 'middle'
            const rotation = radialNames ? `rotate(${leftHalf ? degrees + 180 : degrees} ${lx} ${ly})` : undefined
            const label = table
              ? t('hall.guestAtTable', { name: names[i], table })
              : t('hall.guestUnseated', { name: names[i] })
            return (
              <g
                key={guest.id}
                className={onGuestClick ? 'guest guest--clickable' : 'guest'}
                onClick={onGuestClick ? () => onGuestClick(i) : undefined}
                role={onGuestClick ? 'button' : undefined}
                aria-label={label}
              >
                {activeGuest === i && <circle cx={x} cy={y} r={nodeRadius + 5} className="guest__ring" />}
                <circle cx={x} cy={y} r={nodeRadius} style={{ fill: tableColor(table) }} className="guest__node" />
                {table !== 0 && nodeRadius >= 7 && (
                  <text
                    x={x}
                    y={y}
                    className="guest__table"
                    fontSize={nodeRadius * 0.95}
                    style={{ fill: tableTextColor(table) }}
                  >
                    {table}
                  </text>
                )}
                {showNames && (
                  <text
                    x={lx}
                    y={ly}
                    transform={rotation}
                    textAnchor={anchor}
                    dominantBaseline="middle"
                    className="guest__name"
                    fontSize={fontSize}
                  >
                    {names[i]}
                  </text>
                )}
                <title>{label}</title>
              </g>
            )
          })}
        </g>
      </svg>
      {overlay && <div className="hall__overlay">{overlay}</div>}
      <p className="caption">
        <RichText
          text={t('hall.caption', { guests: formatNumber(n), feuds: formatNumber(wedding.feuds.length) })}
        />
      </p>
    </figure>
  )
}

export const Hall = memo(HallView)
