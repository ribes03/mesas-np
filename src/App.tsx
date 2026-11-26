import { useCallback, useEffect, useMemo, useReducer, useState } from 'react'
import {
  boundGrowth,
  BRUTE_FORCE_COMPLEXITY,
  isProven,
  substitute,
  VERIFY_COMPLEXITY,
} from './algorithms/complexity'
import type { Complexity } from './algorithms/events'
import { ALGORITHMS, defaultAlgorithmFor, findAlgorithm } from './algorithms/registry'
import { isComplete, isValidSeatingPlan, verify } from './algorithms/verify'
import { generateByDifficulty } from './model/generator'
import { randomSeed } from './model/random'
import { formatBigCount, searchSpaceSize } from './model/searchSpace'
import { UNSEATED, type Wedding } from './model/types'
import {
  parseWeddingFile,
  seatingPlanToJson,
  weddingToDimacs,
  weddingToJson,
} from './model/format'
import {
  MAX_GUESTS,
  MAX_STEP_LIMIT,
  MIN_GUESTS,
  parseUrlState,
  serializeUrlState,
  TABLE_CHOICES,
  type AppState,
} from './model/urlState'
import { Player } from './player/player'
import { Controls, type AlgorithmOption, type WeddingSettings } from './ui/Controls'
import { t } from './i18n'
import { Counters, type BoundDisplay } from './ui/Counters'
import { defaultSeries } from './experiment/runExperiment'
import { downloadText } from './ui/download'
import { Experiment, type SeriesOption } from './ui/Experiment'
import { ImportExport } from './ui/ImportExport'
import { formatDuration } from './ui/formatDuration'
import { Hall } from './ui/Hall'
import { Timeline } from './ui/Timeline'

type Mode = 'idle' | 'playing' | 'solving'

const DEFAULT_SPEED = 30
/** Speed slider (0..100) to events per second, on a log scale; 100 means "as fast as possible". */
const speedToRate = (speed: number) => (speed >= 100 ? Infinity : Math.round(10 ** (speed / 20)))
/** Longest time spent applying events in one animation frame, so the page stays responsive. */
const FRAME_BUDGET_MS = 12

function resolveAlgorithm(id: string, k: number) {
  const algorithm = findAlgorithm(id)
  return algorithm && algorithm.supports(k) ? algorithm : defaultAlgorithmFor(k)
}

/** The bound of a method for this wedding, with the arithmetic spelled out. */
function describeBound(c: Complexity, n: number, m: number, k: number, steps: number): BoundDisplay {
  const proven = isProven(c)
  const value = proven ? c.evaluate(n, m, k) : 0n
  return {
    label: t(c.kind === 'polynomial' ? 'counters.bound' : 'counters.worstCase'),
    notation: proven ? c.notation : t('bigO.noProvenBound'),
    expression: proven ? substitute(c.notation, { n, m, k }) : null,
    valueText: formatBigCount(value),
    approximate: value.toString().length > 12,
    ratio: proven && c.kind === 'polynomial' && value > 0n ? steps / Number(value) : null,
    barLabel: t('counters.boundBar'),
  }
}

/** "n 40 → 41: O(n + m) grows by 3 steps; O(3^n) triples", for every distinct bound. */
function describeGrowth(from: { n: number; m: number }, to: { n: number; m: number }, k: number): string {
  const seen = new Set<string>()
  const parts: string[] = []
  for (const c of ALGORITHMS.map((a) => a.complexity).filter(isProven)) {
    if (seen.has(c.notation)) continue
    seen.add(c.notation)
    const g = boundGrowth(c, from, to, k)
    const notation = c.kind === 'exponential' ? substitute(c.notation, { k }, true) : c.notation
    const fmt = (x: bigint) => x.toLocaleString('en-US')
    if (c.kind === 'polynomial') {
      const key = g.delta >= 0n ? 'growth.grows' : 'growth.shrinks'
      parts.push(t(key, { notation, delta: fmt(g.delta < 0n ? -g.delta : g.delta) }))
    } else if (g.factor !== null && g.factor > 0n) {
      const key = g.factor <= 4n ? `growth.times${g.factor}` : 'growth.timesN'
      parts.push(t(key, { notation, factor: fmt(g.factor) }))
    } else if (g.factor !== null) {
      const factor = -g.factor
      const key = factor <= 4n ? `growth.divided${factor}` : 'growth.dividedN'
      parts.push(t(key, { notation, factor: fmt(factor) }))
    } else {
      parts.push(t('growth.changes', { notation, before: formatBigCount(g.before), after: formatBigCount(g.after) }))
    }
  }
  return `${t('growth.change', { from: from.n, to: to.n })} ${parts.join('; ')}`
}

interface Session {
  player: Player
  elapsedMs: number
  runId: number
}

/** Every (algorithm, tables) pair the Experiment can chart, straight from the registry. */
const defaults = defaultSeries(ALGORITHMS)
const SERIES_OPTIONS: SeriesOption[] = ALGORITHMS.flatMap((a) =>
  TABLE_CHOICES.filter((k) => a.supports(k)).map((k) => ({
    algorithmId: a.id,
    k,
    label: `${a.name}, ${k} tables`,
    notation: isProven(a.complexity) ? a.complexity.notation : t('bigO.noProvenBound'),
    kind: a.complexity.kind,
    defaultOn: defaults.some((d) => d.algorithmId === a.id && d.k === k),
  })),
)
type Message = { text: string; kind: 'info' | 'error' } | null

/** State from the address bar, read once when the page opens. */
const initialUrl = parseUrlState(window.location.search, window.location.hash)

export default function App() {
  const [settings, setSettings] = useState<WeddingSettings>(() => {
    const { n, k, difficulty, seed, algorithm, heuristic, stepLimit } = initialUrl.state
    return { n, k, difficulty, seed, algorithm, heuristic, stepLimit }
  })
  const [imported, setImported] = useState<{ wedding: Wedding; label: string } | null>(() =>
    initialUrl.state.importedWedding ? { wedding: initialUrl.state.importedWedding, label: 'from link' } : null,
  )
  const [message, setMessage] = useState<Message>(() =>
    initialUrl.warnings.length ? { text: initialUrl.warnings.join(' '), kind: 'error' } : null,
  )
  const [runId, setRunId] = useState(0)
  const [growthFrom, setGrowthFrom] = useState<{ n: number; m: number } | null>(null)
  const [modeState, setModeState] = useState<{ session: Session | null; mode: Mode }>({ session: null, mode: 'idle' })
  const [speed, setSpeed] = useState(DEFAULT_SPEED)
  const [manualMode, setManualMode] = useState(false)
  const [manual, setManual] = useState<{ wedding: Wedding | null; plan: number[]; checkMs: number }>({
    wedding: null,
    plan: [],
    checkMs: 0,
  })
  const [, rerender] = useReducer((x: number) => x + 1, 0)

  const { n, k, difficulty, seed, heuristic, stepLimit } = settings
  const importedWedding = imported?.wedding ?? null
  const wedding = useMemo(
    () => importedWedding ?? generateByDifficulty(n, difficulty, seed),
    [importedWedding, n, difficulty, seed],
  )
  const algorithm = resolveAlgorithm(settings.algorithm, k)

  const session: Session = useMemo(
    () => ({
      player: new Player(wedding, k, algorithm.run(wedding, k, { heuristic, stepLimit })),
      elapsedMs: 0,
      runId, // a new runId restarts the same run from scratch (Reset)
    }),
    [wedding, k, algorithm, heuristic, stepLimit, runId],
  )
  const player = session.player

  // The mode belongs to one session: a new run always starts paused.
  const mode: Mode = modeState.session === session ? modeState.mode : 'idle'
  const setMode = useCallback((next: Mode) => setModeState({ session, mode: next }), [session])

  // Playback loop: applies events in small batches on each animation frame.
  const rate = speedToRate(speed)
  useEffect(() => {
    if (mode === 'idle') return
    const current = session
    let frame = 0
    let last = performance.now()
    let carry = 0
    const tick = () => {
      const start = performance.now()
      const dt = start - last
      last = start
      const p = current.player
      if (mode === 'solving' || rate === Infinity) {
        while (performance.now() - start < (mode === 'solving' ? 25 : FRAME_BUDGET_MS) && p.advance(5000) > 0);
      } else {
        carry += (rate * dt) / 1000
        const wanted = Math.floor(carry)
        carry -= wanted
        let applied = 0
        while (applied < wanted && performance.now() - start < FRAME_BUDGET_MS) {
          const step = p.advance(Math.min(1000, wanted - applied))
          if (step === 0) break
          applied += step
        }
        if (applied < wanted) carry = 0 // could not keep up: drop the backlog
      }
      current.elapsedMs += dt
      rerender()
      if (p.atEnd) {
        current.elapsedMs += performance.now() - start // the work done in this last frame
        setMode('idle')
        return
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [mode, rate, session, setMode])

  // Open the shared position in the event log (the "step" URL parameter), once.
  // Done in time-budgeted chunks, like playback, so a large step never freezes the page.
  useEffect(() => {
    const target = initialUrl.state.step
    if (target <= 0 || session.runId !== 0) return
    let frame = 0
    const chunk = () => {
      const start = performance.now()
      const p = session.player
      while (p.position < target && performance.now() - start < 25 && p.advance(Math.min(5000, target - p.position)) > 0);
      rerender()
      if (p.position < target && !p.atEnd) frame = requestAnimationFrame(chunk)
    }
    frame = requestAnimationFrame(chunk)
    return () => cancelAnimationFrame(frame)
    // Only for the first run, so a later Reset starts from step 0.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Keep the address bar in step with the settings (the timeline position is added by Copy link).
  const appState = (step: number): AppState => ({
    ...settings,
    algorithm: algorithm.id,
    step,
    importedWedding,
  })
  const { search: urlSearch, hash: urlHash } = serializeUrlState(appState(0))
  useEffect(() => {
    window.history.replaceState(null, '', `${window.location.pathname}${urlSearch}${urlHash}`)
  }, [urlSearch, urlHash])

  const copyLink = async () => {
    const { search, hash, weddingIncluded } = serializeUrlState(appState(player.position))
    if (!weddingIncluded) {
      setMessage({
        text: 'This imported wedding is too large to fit in a link (over 2,000 characters). Export it and share the file instead.',
        kind: 'error',
      })
      return
    }
    const url = `${window.location.origin}${window.location.pathname}${search}${hash}`
    try {
      await navigator.clipboard.writeText(url)
      setMessage({ text: `Link copied (step ${player.position.toLocaleString('en-US')}).`, kind: 'info' })
    } catch {
      window.prompt('Copy this link:', url)
    }
  }

  const fileStem = imported
    ? `wedding-imported-n${wedding.guests.length}`
    : `wedding-n${n}-${difficulty}-seed${seed}`
  const importFile = async (file: File) => {
    try {
      const parsed = parseWeddingFile(file.name, await file.text())
      setImported({ wedding: parsed, label: `${file.name} (${parsed.guests.length} guests, ${parsed.feuds.length} feuds)` })
      setMessage({ text: `Imported ${file.name}.`, kind: 'info' })
    } catch (e) {
      setMessage({ text: `Could not import ${file.name}: ${(e as Error).message}`, kind: 'error' })
    }
  }

  const changeSettings = (patch: Partial<WeddingSettings>) => {
    if ('n' in patch || 'difficulty' in patch || 'seed' in patch) setImported(null)
    // Remember the wedding before a guest-count change, to show how the bounds grow.
    if (patch.n !== undefined && patch.n !== wedding.guests.length) {
      setGrowthFrom({ n: wedding.guests.length, m: wedding.feuds.length })
    } else if (Object.keys(patch).some((key) => key !== 'n')) {
      setGrowthFrom(null)
    }
    setSettings((s) => {
      const next = { ...s, ...patch }
      next.algorithm = resolveAlgorithm(next.algorithm, next.k).id
      return next
    })
  }

  const seek = useCallback(
    (position: number) => {
      setMode('idle')
      player.seek(position)
      rerender()
    },
    [player, setMode],
  )

  // Manual mode keeps its own plan; it starts empty for every new wedding.
  const planFor = (state: typeof manual) =>
    state.wedding === wedding && state.plan.length === wedding.guests.length
      ? state.plan
      : new Array<number>(wedding.guests.length).fill(UNSEATED)
  const manualPlan = planFor(manual)
  const clickGuest = (guest: number) =>
    setManual((previous) => {
      const plan = [...planFor(previous)]
      plan[guest] = plan[guest] >= k ? 1 : plan[guest] + 1
      // Time the check itself, to show that verifying a plan is instant.
      const start = performance.now()
      verify(wedding, plan)
      return { wedding, plan, checkMs: performance.now() - start }
    })
  const manualConflicts = useMemo(() => verify(wedding, manualPlan), [wedding, manualPlan])

  // The independent check: an algorithm can never claim a plan that does not hold.
  let error: string | null = null
  if (player.result === 'found' && !isValidSeatingPlan(wedding, player.plan, k)) {
    const conflicts = verify(wedding, player.plan).length
    error = `Error: "${algorithm.name}" claims a seating plan, but it fails the check (${
      isComplete(wedding, player.plan, k) ? `${conflicts} feuding pairs share a table` : 'some guests are not seated'
    }).`
  }

  const algorithmOptions: AlgorithmOption[] = ALGORITHMS.map((a) => ({
    id: a.id,
    name: a.name,
    description: a.description,
    supported: a.supports(k),
    usesHeuristic: a.usesHeuristic ?? false,
    notation: isProven(a.complexity) ? a.complexity.notation : t('bigO.noProvenBound'),
    kind: a.complexity.kind,
    kindLabel: t(a.complexity.kind === 'polynomial' ? 'bigO.polynomial' : 'bigO.exponential'),
    explanation: t(a.complexity.explanationKey),
  }))
  const guests = wedding.guests.length
  const feuds = wedding.feuds.length
  const guestsNote =
    growthFrom && !imported && growthFrom.n !== guests ? describeGrowth(growthFrom, { n: guests, m: feuds }, k) : null

  const lastEvent = player.lastEvent()
  const activeGuest = manualMode ? null : lastEvent && 'guest' in lastEvent ? lastEvent.guest : null
  const plan = manualMode ? manualPlan : [...player.plan]
  const searchSpace = formatBigCount(searchSpaceSize(k, wedding.guests.length))

  return (
    <div className="app">
      <header className="masthead">
        <h1>Wedding Tables: P vs NP</h1>
        <p>
          Seat every guest so that no two feuding guests share a table. <strong>Checking</strong> a seating plan is
          always fast. <strong>Finding</strong> one with 2 tables is fast too (there is a trick). With 3 or more
          tables, the best known methods blow up exponentially. Watch it happen.
        </p>
      </header>

      <div className="legend-bar">
        <span>{t('bigO.legend')}</span>
        <details>
          <summary>{t('bigO.whatTitle')}</summary>
          <p>{t('bigO.whatBody1')}</p>
          <p>{t('bigO.whatBody2')}</p>
          <p>{t('bigO.whatBody3')}</p>
          <p>{t('bigO.whatBody4')}</p>
        </details>
      </div>

      <main className="layout">
        <Controls
          settings={{ ...settings, algorithm: algorithm.id }}
          importedLabel={imported?.label ?? null}
          minGuests={MIN_GUESTS}
          guestsNote={guestsNote}
          maxStepLimit={MAX_STEP_LIMIT}
          maxGuests={MAX_GUESTS}
          tableChoices={TABLE_CHOICES}
          algorithms={algorithmOptions}
          playing={mode === 'playing'}
          busy={mode === 'solving'}
          atEnd={player.atEnd}
          canStepBack={player.canStepBack}
          speed={speed}
          speedLabel={rate === Infinity ? 'max' : `${rate.toLocaleString('en-US')} steps/s`}
          manualMode={manualMode}
          onChange={changeSettings}
          onNewWedding={() => changeSettings({ seed: randomSeed() })}
          onPlay={() => setMode('playing')}
          onPause={() => setMode('idle')}
          onStep={() => {
            setMode('idle')
            player.stepForward()
            rerender()
          }}
          onStepBack={() => {
            setMode('idle')
            player.stepBack()
            rerender()
          }}
          onReset={() => setRunId((r) => r + 1)}
          onSolve={() => setMode('solving')}
          onSpeed={setSpeed}
          onManualMode={(on) => {
            setMode('idle')
            setManualMode(on)
          }}
        >
          <ImportExport
            canExportPlan={player.result === 'found' && error === null}
            message={message}
            onCopyLink={copyLink}
            onImport={importFile}
            onExportWeddingJson={() => downloadText(`${fileStem}.json`, weddingToJson(wedding), 'application/json')}
            onExportWeddingCol={() => downloadText(`${fileStem}.col`, weddingToDimacs(wedding))}
            onExportPlan={() =>
              downloadText(
                `seating-plan-${fileStem}-k${k}.json`,
                seatingPlanToJson(wedding, player.plan, k, algorithm.id),
                'application/json',
              )
            }
          />
        </Controls>

        <div className="stage">
          <Hall
            wedding={wedding}
            plan={plan}
            activeGuest={activeGuest}
            conflict={manualMode ? null : player.lastConflict}
            onGuestClick={manualMode ? clickGuest : undefined}
            overlay={mode === 'solving' ? 'Solving without animation…' : null}
          />
          {manualMode ? (
            <section className="panel manual" aria-label="Manual mode">
              <h2>Manual mode</h2>
              <p>
                Seated {manualPlan.filter((t) => t !== UNSEATED).length} / {wedding.guests.length} · Conflicts:{' '}
                <strong className={manualConflicts.length ? 'warn' : ''}>{manualConflicts.length}</strong>{' '}
                {manual.plan.length > 0 && (
                  <>
                    · {t('manual.checked', { count: feuds.toLocaleString('en-US'), notation: VERIFY_COMPLEXITY.notation })}{' '}
                    ({formatDuration(manual.checkMs)})
                  </>
                )}
              </p>
              <p role="status" className={isValidSeatingPlan(wedding, manualPlan, k) ? 'result result--found' : 'note'}>
                {isValidSeatingPlan(wedding, manualPlan, k)
                  ? 'Valid seating plan! Checking it was instant; finding it was the hard part.'
                  : 'Click guests to change their table. Red lines are feuding guests at the same table.'}
              </p>
              <button type="button" onClick={() => setManual({ wedding, plan: [], checkMs: 0 })}>
                Clear seating
              </button>
            </section>
          ) : (
            <Timeline
              position={player.position}
              min={player.logStart}
              max={player.total}
              complete={player.exhausted}
              truncated={player.logTruncated}
              capacity={player.capacity}
              disabled={mode === 'solving'}
              onSeek={seek}
            />
          )}
        </div>

        <Counters
          guests={wedding.guests.length}
          seated={player.seated}
          seatings={player.seatings}
          undos={player.undos}
          steps={player.position}
          elapsedMs={session.elapsedMs}
          result={player.result}
          k={k}
          searchSpace={searchSpace}
          everyPlanText={t('counters.everyPlan', {
            notation: BRUTE_FORCE_COMPLEXITY.notation,
            kind: t('bigO.exponential'),
          })}
          bound={describeBound(algorithm.complexity, guests, feuds, k, player.position)}
          error={error}
        />
      </main>

      <Experiment
        seriesOptions={SERIES_OPTIONS}
        maxGuests={MAX_GUESTS}
        maxStepLimit={MAX_STEP_LIMIT}
        version={__APP_VERSION__}
      />

      <footer className="footer">
        <p>
          <strong>What this demo shows, and what it doesn't.</strong> A method running fast on the cases tried here
          is empirical evidence, not a proof. Use the app to learn how a method works and to try to break it with
          hard cases; a claim about its worst-case cost needs a separate mathematical proof.
        </p>
        <p className="version">Wedding Tables v{__APP_VERSION__} · MIT License</p>
      </footer>
    </div>
  )
}
