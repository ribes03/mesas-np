import { formatDuration } from './formatDuration'

export type ResultLabel = 'found' | 'none' | 'limit' | null

interface CountersProps {
  guests: number
  seated: number
  seatings: number
  undos: number
  steps: number
  elapsedMs: number
  result: ResultLabel
  k: number
  searchSpace: string
  /** Shown in red when an algorithm's answer fails the independent check. */
  error: string | null
}

const RESULT_TEXT: Record<Exclude<ResultLabel, null>, string> = {
  found: 'Seating plan found',
  none: 'No seating plan exists',
  limit: 'Step limit reached',
}

export function Counters(props: CountersProps) {
  const number = (x: number) => x.toLocaleString('en-US')
  return (
    <aside className="panel counters" aria-label="Counters">
      <h2>Counters</h2>
      <dl>
        <div>
          <dt>Seated now</dt>
          <dd>
            {number(props.seated)} / {number(props.guests)}
          </dd>
        </div>
        <div>
          <dt>Seatings</dt>
          <dd>{number(props.seatings)}</dd>
        </div>
        <div>
          <dt>Undos</dt>
          <dd className={props.undos > 0 ? 'warn' : ''}>{number(props.undos)}</dd>
        </div>
        <div>
          <dt>Steps</dt>
          <dd>{number(props.steps)}</dd>
        </div>
        <div>
          <dt>Time</dt>
          <dd>{formatDuration(props.elapsedMs)}</dd>
        </div>
      </dl>
      <p className={`result result--${props.result ?? 'pending'}`} role="status">
        {props.result ? RESULT_TEXT[props.result] : 'No result yet'}
      </p>
      {props.error && (
        <p className="error" role="alert">
          {props.error}
        </p>
      )}
      <div className="search-space">
        <span>Possible seating plans</span>
        <strong>
          {props.k}
          <sup>{props.guests}</sup> = {props.searchSpace}
        </strong>
      </div>
    </aside>
  )
}
