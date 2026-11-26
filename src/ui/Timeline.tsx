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
  const fmt = (x: number) => x.toLocaleString('en-US')
  return (
    <section className="panel timeline" aria-label="Timeline">
      <div className="timeline__head">
        <h2>Timeline</h2>
        <span>
          Step {fmt(props.position)} of {fmt(props.max)}
          {props.complete ? '' : ' so far'}
        </span>
      </div>
      <input
        type="range"
        aria-label="Position in the event log"
        min={props.min}
        max={Math.max(props.max, props.min)}
        value={props.position}
        disabled={props.disabled || props.max === 0}
        onChange={(e) => props.onSeek(Number(e.target.value))}
      />
      {props.truncated && (
        <p className="note">
          The log keeps only the last {fmt(props.capacity)} events: steps before {fmt(props.min)} can no longer be
          revisited (counting goes on).
        </p>
      )}
    </section>
  )
}
