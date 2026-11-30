import { parseMath, parseRich, type MathToken } from './notation'

function renderTokens(tokens: MathToken[]): React.ReactNode[] {
  return tokens.map((token, i) => {
    if (token.kind === 'variable') return <var key={i}>{token.value}</var>
    if (token.kind === 'sup') return <sup key={i}>{renderTokens(token.tokens)}</sup>
    if (token.kind === 'sub') return <sub key={i}>{renderTokens(token.tokens)}</sub>
    return token.value
  })
}

/** A formula set like a paper: italic variables, true superscripts, upright operators. */
export function MathInline({ tex }: { tex: string }) {
  return <span className="math">{renderTokens(parseMath(tex))}</span>
}

/** Renders a translated text: `**bold**` becomes <strong>, `$…$` becomes inline math. */
export function RichText({ text }: { text: string }) {
  return (
    <>
      {parseRich(text).map((segment, i) =>
        segment.kind === 'bold' ? (
          <strong key={i}>{segment.value}</strong>
        ) : segment.kind === 'math' ? (
          <MathInline key={i} tex={segment.value} />
        ) : (
          segment.value
        ),
      )}
    </>
  )
}

function svgTokens(tokens: MathToken[], raised = false): React.ReactNode[] {
  return tokens.map((token, i) => {
    if (token.kind === 'variable') return <tspan key={i} fontStyle="italic">{token.value}</tspan>
    if (token.kind === 'sup' || token.kind === 'sub') {
      // Raise (or lower), then come back so the text after it sits on the baseline.
      const shift = token.kind === 'sup' ? 0.45 : -0.25
      return (
        <tspan key={i}>
          <tspan dy={`${-shift}em`} fontSize="0.72em">
            {svgTokens(token.tokens, true)}
          </tspan>
          <tspan dy={`${shift}em`}>{'​'}</tspan>
        </tspan>
      )
    }
    return raised ? token.value : <tspan key={i}>{token.value}</tspan>
  })
}

/** Rich text inside SVG <text>: `$…$` math becomes italic and raised tspans. */
export function SvgRichText({ text }: { text: string }) {
  return (
    <>
      {parseRich(text).map((segment, i) =>
        segment.kind === 'math' ? (
          <tspan key={i}>{svgTokens(parseMath(segment.value))}</tspan>
        ) : (
          <tspan key={i} fontWeight={segment.kind === 'bold' ? 600 : undefined}>
            {segment.value}
          </tspan>
        ),
      )}
    </>
  )
}
