import { useI18n } from '../i18n'
import { formatBigCount } from '../model/searchSpace'
import { SvgRichText } from './RichText'

interface LogRulerProps {
  steps: number
  bound: bigint
}

const W = 260
const H = 74
const LEFT = 4
const RIGHT = W - 10
const TOP = 24
const BASE = 50

/** log10 of a bigint, precise enough for drawing (digits beyond 15 do not move a pixel). */
function log10(value: bigint | number): number {
  if (typeof value === 'number') return value > 0 ? Math.log10(value) : 0
  if (value <= 0n) return 0
  const digits = value.toString()
  return digits.length - 1 + Math.log10(Number(`0.${digits.slice(0, 15)}`) * 10)
}

/**
 * The signature of this page: a strip of semi-log paper from 10⁰ to the bound's decade.
 * The ink bar is the steps used so far, read out at its end; the red mark is the method's
 * bound. On a log ruler a polynomial bound sits close to the bar, while kⁿ waits decades away.
 */
export function LogRuler({ steps, bound }: LogRulerProps) {
  const { t, locale } = useI18n()
  const decades = Math.max(1, Math.ceil(Math.max(log10(bound), log10(steps)) + 1e-9))
  const x = (exponent: number) => LEFT + (Math.min(exponent, decades) / decades) * (RIGHT - LEFT)
  const pxPerDecade = (RIGHT - LEFT) / decades
  const labelEvery = Math.max(1, Math.ceil(decades / 5))

  // The 2..9 lines inside each decade are what make it log paper; thin them when decades are narrow.
  const subdivisions = pxPerDecade >= 14 ? [2, 3, 4, 5, 6, 7, 8, 9] : pxPerDecade >= 7 ? [2, 5] : []
  const minor: number[] = []
  for (let d = 0; d < decades; d++) for (const j of subdivisions) minor.push(d + Math.log10(j))

  const stepsX = x(log10(steps))
  const boundX = x(log10(bound))
  const reading = formatBigCount(BigInt(steps), locale, 4)
  const readingRight = stepsX > W - 70

  return (
    <figure className="ruler-figure">
      <svg className="ruler" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t('counters.boundBar')}>
        <g className="ruler__minor">
          {minor.map((v) => (
            <line key={v} x1={x(v)} x2={x(v)} y1={TOP + 9} y2={BASE} />
          ))}
        </g>
        <g className="ruler__major">
          {Array.from({ length: decades + 1 }, (_, d) => (
            <line key={d} x1={x(d)} x2={x(d)} y1={TOP} y2={BASE} />
          ))}
          <line x1={LEFT} x2={RIGHT} y1={BASE} y2={BASE} />
        </g>
        <rect className="ruler__steps" x={LEFT} y={TOP + 8} width={Math.max(0, stepsX - LEFT)} height={11} />
        {steps > 0 && (
          <text
            className="ruler__reading"
            x={readingRight ? stepsX : stepsX + 4}
            y={TOP - 4}
            textAnchor={readingRight ? 'end' : 'start'}
          >
            <SvgRichText text={`$${reading}$`} />
          </text>
        )}
        <line className="ruler__bound" x1={boundX} x2={boundX} y1={TOP - 2} y2={BASE + 4} />
        <g className="ruler__labels">
          {Array.from({ length: decades + 1 }, (_, d) => d)
            .filter((d) => d % labelEvery === 0 || d === decades)
            .filter((d, i, all) => d === decades || all[i + 1] === undefined || x(all[i + 1]) - x(d) > 26)
            .map((d) => (
              <text key={d} x={x(d)} y={H - 4} textAnchor={d === 0 ? 'start' : d === decades ? 'end' : 'middle'}>
                10
                <tspan dy={-5} fontSize="0.72em">
                  {d}
                </tspan>
              </text>
            ))}
        </g>
      </svg>
      <figcaption className="ruler__caption">{t('gauge.caption')}</figcaption>
    </figure>
  )
}
