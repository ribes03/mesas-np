import { memo } from 'react'
import { useI18n } from '../i18n'
import type { Feud, SeatingPlan, Wedding } from '../model/types'
import { displayGuestName } from './guestName'
import { groupLetter } from './groupLetter'
import { RichText } from './RichText'
import { tableColor, tableTextColor } from './tableColors'

/**
 * Colouring the hall by something other than tables (spectral view):
 * - cut: side of each guest in the Fiedler cut (−1, +1, or 0 on the cut);
 * - heat: level 0..1 on the sequential scale, heat in percent of the unit, and the source guest.
 */
export type HallPaint =
  | { kind: 'cut'; sides: ArrayLike<number> }
  | { kind: 'heat'; levels: ArrayLike<number>; percents: ArrayLike<number>; source: number }

/** Steps of the sequential heat scale (--heat-0 … --heat-6 in index.css). */
const HEAT_STEPS = 7
const heatStep = (level: number) => Math.max(0, Math.min(HEAT_STEPS - 1, Math.round(level * (HEAT_STEPS - 1))))
const SIGN = ['−', '0', '+']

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
  /** Independent groups of the outermost active split (divide and conquer), if any. */
  groups?: number[][] | null
  /** Active splits nested inside the one drawn. */
  nestedSplits?: number
  /** Index in `groups` of the group being solved, or -1. */
  currentGroup?: number
  /** The current bridge guest, or -1. */
  bridge?: number
  /** Colour guests by the spectral cut or by heat instead of by table. */
  paint?: HallPaint | null
  /**
   * Gradient flow: every guest's distribution over the k tables (guest g, table t at g * k + t,
   * 0..255). Drawn as a k-slice disc that becomes a solid table colour as the argmax dominates.
   */
  distributions?: { k: number; values: Uint8Array } | null
}

/** Each group gets its own stroke pattern, so groups differ without relying on colour. */
const GROUP_DASHES = ['5 3', '1.5 3', '9 3 2 3', '2 2', '12 4', '4 2 1 2']

const SIZE = 640
const CENTER = SIZE / 2

/** The wedding as a graph: guests on a circle, feuds as lines, fill colour = table. */
function HallView({
  wedding,
  plan,
  activeGuest = null,
  conflict = null,
  onGuestClick,
  overlay,
  groups = null,
  currentGroup = -1,
  bridge = -1,
  nestedSplits = 0,
  paint = null,
  distributions = null,
}: HallProps) {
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

  // Which group each guest belongs to while a split is active (-1: none).
  const groupOf = new Int32Array(n).fill(-1)
  groups?.forEach((members, index) => members.forEach((g) => (groupOf[g] = index)))
  /** Members of a group pulled towards the centre, in circle order: the group's outline. */
  const outline = (members: number[]) => {
    const inner = ringRadius - nodeRadius - 9
    return [...members]
      .sort((a, b) => a - b)
      .map((g) => {
        const { angle } = positions[g]
        return `${CENTER + inner * Math.cos(angle)},${CENTER + inner * Math.sin(angle)}`
      })
      .join(' ')
  }

  /** Slices (table, share) of a guest's distribution, largest first; null when one table holds ≥ 98 %. */
  const slicesOf = (i: number): { table: number; share: number }[] | null => {
    if (!distributions || paint) return null
    const { k, values } = distributions
    let total = 0
    for (let t = 0; t < k; t++) total += values[i * k + t]
    if (total === 0) return null
    const slices = Array.from({ length: k }, (_, t) => ({ table: t + 1, share: values[i * k + t] / total }))
    if (Math.max(...slices.map((s) => s.share)) >= 0.98) return null
    return slices.filter((s) => s.share > 0.005)
  }
  const shareOf = (i: number, table: number) => {
    if (!distributions || table <= 0) return null
    const { k, values } = distributions
    let total = 0
    for (let t = 0; t < k; t++) total += values[i * k + t]
    return total ? values[i * k + table - 1] / total : null
  }

  const isLastConflict = (f: Feud) => conflict !== null && f.a === conflict.a && f.b === conflict.b
  const clash = (f: Feud) => plan[f.a] !== 0 && plan[f.a] === plan[f.b]
  const crossesCut = (f: Feud) =>
    paint?.kind === 'cut' && paint.sides[f.a] !== 0 && paint.sides[f.b] !== 0 && paint.sides[f.a] !== paint.sides[f.b]
  /** Fill, inner mark and its colour of a guest node under the current colouring. */
  const look = (i: number, table: number): { fill: string; mark: string | null; ink: string } => {
    if (paint?.kind === 'cut') {
      const side = Math.sign(paint.sides[i])
      return {
        fill: side < 0 ? 'var(--cut-minus)' : side > 0 ? 'var(--cut-plus)' : 'var(--table-unseated)',
        mark: SIGN[side + 1],
        ink: side > 0 ? 'var(--field)' : 'var(--ink)',
      }
    }
    if (paint?.kind === 'heat') {
      const step = heatStep(paint.levels[i])
      return {
        fill: `var(--heat-${step})`,
        // Before any heat is dropped (source −1) the cold nodes carry no number.
        mark: paint.source < 0 ? null : formatNumber(paint.percents[i], paint.percents[i] < 9.95 ? 1 : 0),
        ink: step >= 4 ? 'var(--field)' : 'var(--ink)',
      }
    }
    return { fill: tableColor(table), mark: table ? String(table) : null, ink: tableTextColor(table) }
  }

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
                className={clash(f) ? 'feud feud--clash' : crossesCut(f) ? 'feud feud--cut' : 'feud'}
                strokeDasharray={isLastConflict(f) ? '6 4' : crossesCut(f) && !clash(f) ? '4 3' : undefined}
              />
            )
          })}
        </g>
        {groups && (
          <g className="groups" aria-hidden="true">
            {groups.map((members, index) =>
              members.length >= 3 ? (
                <polygon
                  key={index}
                  points={outline(members)}
                  className={index === currentGroup ? 'group-outline group-outline--current' : 'group-outline'}
                  strokeDasharray={index === currentGroup ? undefined : GROUP_DASHES[index % GROUP_DASHES.length]}
                />
              ) : null,
            )}
          </g>
        )}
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
            const tableLabel = table
              ? t('hall.guestAtTable', { name: names[i], table })
              : t('hall.guestUnseated', { name: names[i] })
            const { fill, mark, ink } = look(i, table)
            const slices = slicesOf(i)
            const share = shareOf(i, table)
            const label =
              share !== null && !paint
                ? `${tableLabel} · ${t('hall.flowShare', { percent: formatNumber(share * 100) })}`
                :
              paint?.kind === 'cut'
                ? `${tableLabel} · ${t('hall.cutSide', { name: names[i], side: SIGN[Math.sign(paint.sides[i]) + 1] })}`
                : paint?.kind === 'heat'
                  ? `${tableLabel} · ${t('hall.heatValue', { name: names[i], percent: mark ?? '0' })}`
                  : tableLabel
            return (
              <g
                key={guest.id}
                className={onGuestClick ? 'guest guest--clickable' : 'guest'}
                onClick={onGuestClick ? () => onGuestClick(i) : undefined}
                role={onGuestClick ? 'button' : undefined}
                aria-label={label}
              >
                {activeGuest === i && <circle cx={x} cy={y} r={nodeRadius + 5} className="guest__ring" />}
                {groupOf[i] >= 0 && (
                  <circle
                    cx={x}
                    cy={y}
                    r={nodeRadius + 3}
                    className={groupOf[i] === currentGroup ? 'guest__group guest__group--current' : 'guest__group'}
                    strokeDasharray={
                      groupOf[i] === currentGroup ? undefined : GROUP_DASHES[groupOf[i] % GROUP_DASHES.length]
                    }
                  />
                )}
                {bridge === i && (
                  <polygon
                    className="guest__bridge"
                    points={[0, 1, 2, 3]
                      .map((q) => {
                        const a = (q * Math.PI) / 2
                        const r = nodeRadius + 8
                        return `${x + r * Math.cos(a)},${y + r * Math.sin(a)}`
                      })
                      .join(' ')}
                  />
                )}
                {paint?.kind === 'heat' && paint.source === i && (
                  <circle cx={x} cy={y} r={nodeRadius + 7} className="guest__source" />
                )}
                {slices ? (
                  <g className="guest__pie">
                    {pieSlices(x, y, nodeRadius, slices).map((slice) => (
                      <path key={slice.table} d={slice.d} style={{ fill: tableColor(slice.table) }} />
                    ))}
                    <circle cx={x} cy={y} r={nodeRadius} className="guest__pie-rim" />
                  </g>
                ) : (
                  <circle cx={x} cy={y} r={nodeRadius} style={{ fill }} className="guest__node" />
                )}
                {!paint && table === 0 && groupOf[i] >= 0 && nodeRadius >= 7 && (
                  <text x={x} y={y} className="guest__letter" fontSize={nodeRadius * 0.9}>
                    {groupLetter(groupOf[i])}
                  </text>
                )}
                {mark !== null && nodeRadius >= 7 && (
                  <text
                    x={x}
                    y={y}
                    className={slices ? 'guest__table guest__table--halo' : 'guest__table'}
                    fontSize={nodeRadius * (mark.length > 2 ? 0.62 : 0.95)}
                    style={{ fill: slices ? 'var(--ink)' : ink }}
                  >
                    {mark}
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
      {paint?.kind === 'heat' && paint.source < 0 && (
        <p className="caption caption--hint" role="status">
          {t('heat.clickPrompt')}
        </p>
      )}
      {(groups || bridge >= 0) && (
        <p className="caption caption--groups" role="status">
          {groups && (
            <RichText
              text={t(currentGroup >= 0 ? 'hall.groupsSolving' : 'hall.groups', {
                list: groups
                  .map((members, index) => t('hall.groupItem', { letter: groupLetter(index), size: formatNumber(members.length) }))
                  .join(', '),
                letter: currentGroup >= 0 ? groupLetter(currentGroup) : '',
              })}
            />
          )}
          {groups && nestedSplits > 0 && <> · {t('hall.nested', { count: formatNumber(nestedSplits) })}</>}
          {groups && bridge >= 0 && ' · '}
          {bridge >= 0 && bridge < n && <RichText text={t('hall.bridgeGuest', { name: names[bridge] })} />}
        </p>
      )}
    </figure>
  )
}

/** SVG paths of a pie: one slice per table, clockwise from the top, sized by share. */
function pieSlices(cx: number, cy: number, r: number, slices: { table: number; share: number }[]) {
  let angle = -Math.PI / 2
  return slices.map(({ table, share }) => {
    const start = angle
    const end = angle + share * 2 * Math.PI
    angle = end
    const large = end - start > Math.PI ? 1 : 0
    const x1 = cx + r * Math.cos(start)
    const y1 = cy + r * Math.sin(start)
    const x2 = cx + r * Math.cos(end)
    const y2 = cy + r * Math.sin(end)
    return { table, d: `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} Z` }
  })
}

export const Hall = memo(HallView)
