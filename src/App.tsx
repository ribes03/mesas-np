import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import {
  boundGrowth,
  BRUTE_FORCE_COMPLEXITY,
  isProven,
  substitute,
  VERIFY_COMPLEXITY,
} from './algorithms/complexity'
import { chromaticNumber } from './algorithms/chromatic'
import { MAX_STEP_SIZE, MIN_STEP_SIZE } from './algorithms/gradientFlow'
import { ALGORITHMS, defaultAlgorithmFor, findAlgorithm } from './algorithms/registry'
import { isComplete, isValidSeatingPlan, verify } from './algorithms/verify'
import { defaultSeries } from './experiment/runExperiment'
import {
  createI18n,
  detectLanguage,
  I18nContext,
  LANGUAGES,
  readStoredLanguage,
  storeLanguage,
  type I18n,
  type Language,
  type Params,
} from './i18n'
import { LocalizedError } from './model/errors'
import { parseWeddingFile, seatingPlanToJson, weddingToDimacs, weddingToJson } from './model/format'
import { generateByDifficulty } from './model/generator'
import { randomSeed } from './model/random'
import { formatBigCount, searchSpaceSize } from './model/searchSpace'
import {
  cutSides,
  heatHorizon,
  heatSnapshot,
  SPECTRAL_MAX_GUESTS,
  spectrumAvailable,
  spectrumOf,
} from './model/spectral'
import { UNSEATED, type Wedding } from './model/types'
import {
  MAX_GUESTS,
  MAX_STEP_LIMIT,
  MIN_GUESTS,
  parseUrlState,
  serializeUrlState,
  TABLE_CHOICES,
  type AppState,
  type HallColor,
} from './model/urlState'
import { Player } from './player/player'
import { Controls, type AlgorithmOption, type WeddingSettings } from './ui/Controls'
import { Counters } from './ui/Counters'
import { downloadText } from './ui/download'
import { Experiment, type SeriesOption } from './ui/Experiment'
import { formatDuration } from './ui/formatDuration'
import { displayGuestName } from './ui/guestName'
import { Hall, type HallPaint } from './ui/Hall'
import { HeatDiffusion } from './ui/HeatDiffusion'
import { ImportExport } from './ui/ImportExport'
import { math, toPlainText } from './ui/notation'
import { RichText } from './ui/RichText'
import { SpectralPanel, type SpectralSummary } from './ui/SpectralPanel'
import { Timeline } from './ui/Timeline'

type Mode = 'idle' | 'playing' | 'solving'

const DEFAULT_SPEED = 30
/** Heat diffusion: seconds the animation takes from t = 0 to the horizon. */
const HEAT_ANIMATION_SECONDS = 8
/** Speed slider (0..100) to events per second, on a log scale; 100 means "as fast as possible". */
const speedToRate = (speed: number) => (speed >= 100 ? Infinity : Math.round(10 ** (speed / 20)))
/** Longest time spent applying events in one animation frame, so the page stays responsive. */
const FRAME_BUDGET_MS = 12

function resolveAlgorithm(id: string, k: number) {
  const algorithm = findAlgorithm(id)
  return algorithm && algorithm.supports(k) ? algorithm : defaultAlgorithmFor(k)
}

/** "n 40 → 41: O(n + m) grows by 3 steps; O(3^n) triples", for every distinct bound. */
function describeGrowth(
  from: { n: number; m: number },
  to: { n: number; m: number },
  k: number,
  { t, formatNumber, locale }: I18n,
): string {
  const seen = new Set<string>()
  const parts: string[] = []
  for (const c of ALGORITHMS.map((a) => a.complexity).filter(isProven)) {
    if (seen.has(c.notation)) continue
    seen.add(c.notation)
    const g = boundGrowth(c, from, to, k)
    const notation = math(c.kind === 'exponential' ? substitute(c.notation, { k }, true) : c.notation)
    if (c.kind === 'polynomial') {
      const key = g.delta >= 0n ? 'growth.grows' : 'growth.shrinks'
      parts.push(t(key, { notation, delta: formatNumber(g.delta < 0n ? -g.delta : g.delta) }))
    } else if (g.factor !== null && g.factor > 0n) {
      const key = g.factor <= 4n ? `growth.times${g.factor}` : 'growth.timesN'
      parts.push(t(key, { notation, factor: formatNumber(g.factor) }))
    } else if (g.factor !== null) {
      const factor = -g.factor
      const key = factor <= 4n ? `growth.divided${factor}` : 'growth.dividedN'
      parts.push(t(key, { notation, factor: formatNumber(factor) }))
    } else {
      const before = formatBigCount(g.before, locale)
      parts.push(t('growth.changes', { notation, before, after: formatBigCount(g.after, locale) }))
    }
  }
  return `${t('growth.change', { from: from.n, to: to.n })} ${parts.join('; ')}`
}

/**
 * "3 independent groups of 7, 8 and 9 guests: 3⁷ + 3⁸ + 3⁹ ≈ … instead of 3²⁴ ≈ …": what solving
 * the groups separately saves, with the arithmetic visible.
 */
function describeGain(groups: number[][], k: number, { t, formatNumber, locale }: I18n): string {
  const sizes = groups.map((g) => g.length).sort((a, b) => a - b)
  const total = sizes.reduce((a, b) => a + b, 0)
  const sum = sizes.reduce((acc, size) => acc + BigInt(k) ** BigInt(size), 0n)
  const whole = BigInt(k) ** BigInt(total)
  const value = (v: bigint) => `${v.toString().length > 12 ? '≈' : '='} ${formatBigCount(v, locale)}`
  const terms =
    sizes.length <= 4
      ? sizes.map((size) => `${k}^${size}`).join(' + ')
      : `${k}^${sizes[0]} + ${k}^${sizes[1]} + … + ${k}^${sizes[sizes.length - 1]}`
  const formula = `$${terms} ${value(sum)}$ ${t('gain.insteadOf')} $${k}^{${total}} ${value(whole)}$`
  const list = new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' })
  return sizes.length <= 6
    ? t('gain.few', { count: sizes.length, sizes: list.format(sizes.map((s) => formatNumber(s))), formula })
    : t('gain.many', { count: sizes.length, largest: formatNumber(sizes[sizes.length - 1]), formula })
}

interface Session {
  player: Player
  elapsedMs: number
  runId: number
}

/**
 * A message for the user, kept as translation keys so it follows language changes.
 * `reason` is a nested message (e.g. why an import failed).
 */
interface Message {
  kind: 'info' | 'error'
  key: string
  params?: Params
  reason?: { key: string; params?: Params; raw?: string }
}

function messageText(message: Message, t: I18n['t']): string {
  const reason = message.reason ? (message.reason.raw ?? t(message.reason.key, message.reason.params)) : undefined
  return t(message.key, reason === undefined ? message.params : { ...message.params, reason })
}

/** State from the address bar, read once when the page opens. */
const initialUrl = parseUrlState(window.location.search, window.location.hash)
const initialLanguage = detectLanguage({
  urlLang: initialUrl.state.lang,
  stored: readStoredLanguage(),
  browser: navigator.language,
})

export default function App() {
  const [language, setLanguage] = useState<Language>(initialLanguage)
  const i18n = useMemo(() => createI18n(language), [language])
  const { t, formatNumber, locale } = i18n
  const [settings, setSettings] = useState<WeddingSettings>(() => {
    const { n, k, difficulty, structure, seed, algorithm, heuristic, stepLimit, stepSize } = initialUrl.state
    return { n, k, difficulty, structure, seed, algorithm, heuristic, stepLimit, stepSize }
  })
  // `fileName` is null when the wedding came from a link.
  const [imported, setImported] = useState<{ wedding: Wedding; fileName: string | null } | null>(() =>
    initialUrl.state.importedWedding ? { wedding: initialUrl.state.importedWedding, fileName: null } : null,
  )
  const [message, setMessage] = useState<Message | null>(() => {
    const warning = initialUrl.warnings[0]
    if (!warning) return null
    const { reasonKey, ...reasonParams } = warning.params
    return { kind: 'error', key: warning.key, reason: { key: String(reasonKey ?? ''), params: reasonParams } }
  })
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
  const [spectralOpen, setSpectralOpen] = useState(initialUrl.state.spectral)
  const [showDistributions, setShowDistributions] = useState(true)
  const [colouring, setColouring] = useState<HallColor>(initialUrl.state.color)
  // Heat diffusion: a unit of heat on one guest, and the time t (opt-in, never autoplays).
  const [heat, setHeat] = useState<{ wedding: Wedding | null; source: number | null; t: number }>(() => ({
    wedding: null,
    source: initialUrl.state.heatSource,
    t: initialUrl.state.heatTime,
  }))
  const [heatPlaying, setHeatPlaying] = useState(false)
  const heatTimeRef = useRef(heat.t)
  useEffect(() => {
    heatTimeRef.current = heat.t
  }, [heat.t])

  const { n, k, difficulty, structure, seed, heuristic, stepLimit, stepSize } = settings
  const importedWedding = imported?.wedding ?? null
  const wedding = useMemo(
    () => importedWedding ?? generateByDifficulty(n, difficulty, seed, structure),
    [importedWedding, n, difficulty, seed, structure],
  )
  // The heat belongs to one wedding (the one from the link at first); a new wedding clears it.
  const heatValid =
    heat.source !== null && heat.source < wedding.guests.length && (heat.wedding === null || heat.wedding === wedding)
  const heatSource = heatValid ? heat.source : null
  const heatHorizonT = useMemo(
    () => (heatSource !== null && spectrumAvailable(wedding) ? heatHorizon(wedding, heatSource) : 1),
    [wedding, heatSource],
  )
  // Heat animation: t grows with the square of the elapsed fraction, so the fast early spreading
  // gets screen time; it stops at the horizon. Started only by the Play button.
  useEffect(() => {
    if (!heatPlaying) return
    let frame = 0
    const start = performance.now()
    const from = Math.min(1, Math.sqrt(heatTimeRef.current / heatHorizonT))
    const tick = () => {
      const position = Math.min(1, from + (performance.now() - start) / 1000 / HEAT_ANIMATION_SECONDS)
      setHeat((h) => ({ ...h, t: heatHorizonT * position * position }))
      if (position >= 1) setHeatPlaying(false)
      else frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [heatPlaying, heatHorizonT])
  const algorithm = resolveAlgorithm(settings.algorithm, k)

  const session: Session = useMemo(
    () => ({
      player: new Player(wedding, k, algorithm.run(wedding, k, { heuristic, stepLimit, stepSize })),
      elapsedMs: 0,
      runId, // a new runId restarts the same run from scratch (Reset)
    }),
    [wedding, k, algorithm, heuristic, stepLimit, stepSize, runId],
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


  // The page language: <html lang>, the tab title and the saved choice.
  useEffect(() => {
    document.documentElement.lang = language
    document.title = toPlainText(t('app.title'))
  }, [language, t])
  const changeLanguage = (next: Language) => {
    setLanguage(next)
    storeLanguage(next)
  }

  // Keep the address bar in step with the settings (the timeline position is added by Copy link).
  const appState = (step: number): AppState => ({
    ...settings,
    algorithm: algorithm.id,
    step,
    importedWedding,
    lang: language,
    spectral: spectralOpen,
    color: colouring,
    heatSource,
    // While the animation runs the address bar is left alone (it would change on every frame).
    heatTime: heatSource === null || heatPlaying ? 0 : heat.t,
  })
  const { search: urlSearch, hash: urlHash } = serializeUrlState(appState(0))
  useEffect(() => {
    window.history.replaceState(null, '', `${window.location.pathname}${urlSearch}${urlHash}`)
  }, [urlSearch, urlHash])

  const copyLink = async () => {
    const { search, hash, weddingIncluded } = serializeUrlState(appState(player.position))
    if (!weddingIncluded) {
      setMessage({ kind: 'error', key: 'share.tooLarge' })
      return
    }
    const url = `${window.location.origin}${window.location.pathname}${search}${hash}`
    try {
      await navigator.clipboard.writeText(url)
      setMessage({ kind: 'info', key: 'share.copied', params: { step: formatNumber(player.position) } })
    } catch {
      window.prompt(t('share.copyPrompt'), url)
    }
  }

  const fileStem = imported
    ? `wedding-imported-n${wedding.guests.length}`
    : `wedding-n${n}-${difficulty}${structure === 'random' ? '' : `-${structure}`}-seed${seed}`
  const importFile = async (file: File) => {
    try {
      const parsed = parseWeddingFile(file.name, await file.text())
      setImported({ wedding: parsed, fileName: file.name })
      setMessage({ kind: 'info', key: 'io.imported', params: { file: file.name } })
    } catch (e) {
      const reason =
        e instanceof LocalizedError ? { key: e.key, params: e.params } : { key: '', raw: (e as Error).message }
      setMessage({ kind: 'error', key: 'io.importFailed', params: { file: file.name }, reason })
    }
  }

  const changeSettings = (patch: Partial<WeddingSettings>) => {
    if ('n' in patch || 'difficulty' in patch || 'seed' in patch || 'structure' in patch) setImported(null)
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
    const reason = isComplete(wedding, player.plan, k)
      ? t('error.invalidPlanConflicts', { count: formatNumber(conflicts) })
      : t('error.invalidPlanUnseated')
    error = t('error.invalidPlan', { name: t(algorithm.nameKey), reason })
  }

  const algorithmOptions: AlgorithmOption[] = ALGORITHMS.map((a) => ({
    id: a.id,
    name: t(a.nameKey),
    description: t(a.descriptionKey),
    supported: a.supports(k),
    usesHeuristic: a.usesHeuristic ?? false,
    usesStepSize: a.usesStepSize ?? false,
    oneSided: a.oneSided ?? false,
    notation: isProven(a.complexity) ? a.complexity.notation : t('bigO.noProvenBound'),
    kind: a.complexity.kind,
    explanation: t(a.complexity.explanationKey),
  }))
  // Every (algorithm, tables) pair the Experiment can chart, straight from the registry.
  const seriesOptions: SeriesOption[] = useMemo(() => {
    const defaults = defaultSeries(ALGORITHMS)
    // Methods that use the heuristic come twice (without and with DSATUR), so both can be compared.
    return ALGORITHMS.flatMap((a) =>
      TABLE_CHOICES.filter((k) => a.supports(k)).flatMap((k) =>
        (a.usesHeuristic ? [false, true] : [undefined]).map((heuristic) => ({
          algorithmId: a.id,
          k,
          heuristic,
          label: t(heuristic ? 'experiment.seriesLabelDsatur' : 'experiment.seriesLabel', { name: t(a.nameKey), k }),
          notation: isProven(a.complexity) ? a.complexity.notation : t('bigO.noProvenBound'),
          kind: a.complexity.kind,
          oneSided: a.oneSided ?? false,
          maxGuests: a.maxGuests ?? null,
          defaultOn: !heuristic && defaults.some((d) => d.algorithmId === a.id && d.k === k),
        })),
      ),
    )
  }, [t])
  const guests = wedding.guests.length
  const feuds = wedding.feuds.length
  // Feuds of the same wedding with one more guest, to preview how every bound grows.
  const nextFeuds = useMemo(
    () => (n < MAX_GUESTS ? generateByDifficulty(n + 1, difficulty, seed, structure).feuds.length : null),
    [n, difficulty, seed, structure],
  )
  let guestsNote: string | null = null
  if (!imported && growthFrom && growthFrom.n !== guests) {
    guestsNote = describeGrowth(growthFrom, { n: guests, m: feuds }, k, i18n)
  } else if (!imported && nextFeuds !== null) {
    guestsNote = describeGrowth({ n: guests, m: feuds }, { n: guests + 1, m: nextFeuds }, k, i18n)
  }

  // Spectral view: computed only while the panel is open (polynomial, a few milliseconds).
  // Large imported weddings are refused (Jacobi is O(n³) per sweep): see SPECTRAL_MAX_GUESTS.
  const spectralFits = spectrumAvailable(wedding)
  const spectrum = useMemo(
    () => (spectralOpen && spectralFits ? spectrumOf(wedding) : null),
    [spectralOpen, spectralFits, wedding],
  )
  const chromatic = useMemo(
    () => (spectralOpen && spectralFits ? chromaticNumber(wedding) : null),
    [spectralOpen, spectralFits, wedding],
  )
  const sides = useMemo(() => (spectrum?.fiedlerVector ? cutSides(spectrum.fiedlerVector) : null), [spectrum])
  const spectralSummary: SpectralSummary | null = spectrum && {
    guests,
    components: spectrum.components,
    fiedlerValue: spectrum.fiedlerValue,
    adjacencyMax: spectrum.adjacencyMax,
    adjacencyMin: spectrum.adjacencyMin,
    hoffmanRaw: spectrum.hoffmanRaw,
    hoffman: spectrum.hoffman,
    chromatic,
    sweeps: spectrum.sweeps,
    rotations: spectrum.rotations,
    cut: sides && {
      minus: sides.filter((s) => s < 0).length,
      plus: sides.filter((s) => s > 0).length,
      zero: sides.filter((s) => s === 0).length,
      crossing: wedding.feuds.filter((f) => sides[f.a] * sides[f.b] < 0).length,
    },
  }
  let paint: HallPaint | null = null
  if (spectralOpen && !manualMode && colouring === 'cut' && sides) paint = { kind: 'cut', sides }
  const heatOn = spectralOpen && !manualMode && colouring === 'heat' && spectrum !== null
  const snapshot = heatOn && heatSource !== null ? heatSnapshot(wedding, spectrum, heatSource, heat.t) : null
  if (snapshot && heatSource !== null) {
    paint = {
      kind: 'heat',
      levels: snapshot.levels,
      percents: Array.from(snapshot.heat, (x) => Math.max(0, x * 100)),
      source: heatSource,
    }
  } else if (heatOn) {
    // No heat dropped yet: a cold hall (never the table colours), waiting for a click.
    const zeros = new Array<number>(wedding.guests.length).fill(0)
    paint = { kind: 'heat', levels: zeros, percents: zeros, source: -1 }
  }
  const dropHeat = (guest: number) => {
    setHeatPlaying(false)
    setHeat({ wedding, source: guest, t: 0 })
  }
  const playHeat = () => {
    if (heatSource === null) return
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    // Start over from t = 0 when at the end; with reduced motion jump to the end instead of animating.
    if (reduceMotion) {
      setHeat((h) => ({ ...h, wedding, t: heatHorizonT }))
      return
    }
    if (heat.t >= heatHorizonT * 0.999) {
      heatTimeRef.current = 0
      setHeat((h) => ({ ...h, wedding, t: 0 }))
    }
    setHeatPlaying(true)
  }
  const heatPanel = (
    <HeatDiffusion
      stats={{
        sourceName: heatSource === null ? null : displayGuestName(wedding.guests[heatSource].name, t),
        t: heat.t,
        total: snapshot ? snapshot.heat.reduce((a, b) => a + b, 0) : 1,
        componentSize: snapshot?.members.length ?? 0,
        guests,
        minPercent: snapshot ? Math.max(0, snapshot.min * 100) : 0,
        maxPercent: snapshot ? snapshot.max * 100 : 0,
        agreement: snapshot?.agreement ?? null,
        agreementOf: snapshot?.agreementOf ?? 0,
      }}
      position={Math.min(1, Math.sqrt(heat.t / heatHorizonT))}
      playing={heatPlaying}
      onPosition={(position) => {
        setHeatPlaying(false)
        setHeat((h) => ({ ...h, wedding, t: heatHorizonT * position * position }))
      }}
      onPlay={playHeat}
      onPause={() => setHeatPlaying(false)}
      onRestart={() => {
        setHeatPlaying(false)
        setHeat((h) => ({ ...h, wedding, t: 0 }))
      }}
    />
  )

  const lastEvent = player.lastEvent()
  const activeGuest = manualMode ? null : lastEvent && 'guest' in lastEvent ? lastEvent.guest : null
  const plan = manualMode ? manualPlan : [...player.plan]
  const formatBig = (value: bigint) => formatBigCount(value, locale)
  const importedLabel = imported
    ? imported.fileName
      ? t('io.importedLabel', { file: imported.fileName, guests: formatNumber(guests), feuds: formatNumber(feuds) })
      : t('io.fromLink')
    : null

  return (
    <I18nContext.Provider value={i18n}>
      <div className="app">
        <header className="masthead">
          <div className="masthead__top">
            <h1>
              <RichText text={t('app.title')} />
            </h1>
            <div className="segmented language-switch" role="radiogroup" aria-label={t('app.language')}>
              {LANGUAGES.map((l) => (
                <button
                  key={l}
                  type="button"
                  role="radio"
                  lang={l}
                  aria-checked={language === l}
                  aria-label={t(`app.language.${l}`)}
                  className={language === l ? 'active' : ''}
                  onClick={() => changeLanguage(l)}
                >
                  {l.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
          <p>
            <RichText text={t('app.intro')} />
          </p>
        </header>

        <div className="legend-bar">
          <span className="legend-bar__defs">
            <RichText text={t('bigO.legend')} />
          </span>
          <details>
            <summary>
              <RichText text={t('bigO.whatTitle')} />
            </summary>
            {(['bigO.whatBody1', 'bigO.whatBody2', 'bigO.whatBody3', 'bigO.whatBody4'] as const).map((key) => (
              <p key={key}>
                <RichText text={t(key)} />
              </p>
            ))}
          </details>
        </div>

        <main className="layout">
          <Controls
            settings={{ ...settings, algorithm: algorithm.id }}
            importedLabel={importedLabel}
            minGuests={MIN_GUESTS}
            guestsNote={guestsNote}
            maxStepLimit={MAX_STEP_LIMIT}
            stepSizeRange={{ min: MIN_STEP_SIZE, max: MAX_STEP_SIZE }}
            maxGuests={MAX_GUESTS}
            tableChoices={TABLE_CHOICES}
            algorithms={algorithmOptions}
            playing={mode === 'playing'}
            busy={mode === 'solving'}
            atEnd={player.atEnd}
            canStepBack={player.canStepBack}
            speed={speed}
            rate={rate}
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
              message={message && { kind: message.kind, text: messageText(message, t) }}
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
              onGuestClick={manualMode ? clickGuest : heatOn ? dropHeat : undefined}
              overlay={mode === 'solving' ? t('app.solving') : null}
            groups={manualMode ? null : (player.splitStack[0]?.groups ?? null)}
            currentGroup={manualMode ? -1 : (player.splitStack[0]?.current ?? -1)}
            nestedSplits={manualMode ? 0 : Math.max(0, player.splitStack.length - 1)}
            bridge={manualMode || !algorithm.emitsSplits || player.atEnd ? -1 : player.bridge}
              paint={paint}
              distributions={
                !manualMode && showDistributions && player.flow ? { k, values: player.flow.distribution } : null
              }
            />
            {manualMode ? (
              <section className="panel manual" aria-label={t('manual.title')}>
                <h2>{t('manual.title')}</h2>
                <p>
                  {t('manual.seated', {
                    seated: formatNumber(manualPlan.filter((table) => table !== UNSEATED).length),
                    total: formatNumber(guests),
                  })}{' '}
                  · {t('manual.conflicts')}{' '}
                  <strong className={manualConflicts.length ? 'warn' : ''}>{formatNumber(manualConflicts.length)}</strong>{' '}
                  {manual.plan.length > 0 && (
                    <>
                      ·{' '}
                      <RichText
                        text={t('manual.checked', {
                          count: formatNumber(feuds),
                          notation: math(VERIFY_COMPLEXITY.notation),
                        })}
                      />{' '}
                      ({formatDuration(manual.checkMs, formatNumber)})
                    </>
                  )}
                </p>
                <p role="status" className={isValidSeatingPlan(wedding, manualPlan, k) ? 'result result--found' : 'note'}>
                  {isValidSeatingPlan(wedding, manualPlan, k) ? t('manual.valid') : t('manual.hint')}
                </p>
                <button type="button" onClick={() => setManual({ wedding, plan: [], checkMs: 0 })}>
                  {t('manual.clear')}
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
            <SpectralPanel
              open={spectralOpen}
              onToggle={setSpectralOpen}
              summary={spectralSummary}
              tooLarge={spectralFits ? null : SPECTRAL_MAX_GUESTS}
              k={k}
              colouring={colouring}
              onColouring={setColouring}
              manualMode={manualMode}
              heat={heatPanel}
            />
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
            searchSpace={searchSpaceSize(k, guests)}
            everyPlanNotation={BRUTE_FORCE_COMPLEXITY.notation}
            bound={{
              kind: algorithm.complexity.kind,
              notation: isProven(algorithm.complexity) ? algorithm.complexity.notation : null,
              expression: substitute(algorithm.complexity.notation, { n: guests, m: feuds, k }),
              value: isProven(algorithm.complexity) ? algorithm.complexity.evaluate(guests, feuds, k) : 0n,
            }}
            formatBig={formatBig}
          division={
            algorithm.emitsSplits
              ? { splits: player.splits, largestGroup: player.largestGroupSolved, depth: player.depth }
              : null
          }
          gain={
            algorithm.emitsSplits && (player.splitStack[0]?.groups ?? player.lastSplit)
              ? describeGain(player.splitStack[0]?.groups ?? player.lastSplit!, k, i18n)
              : null
          }
            flow={
              algorithm.oneSided
                ? {
                    energy: player.flow?.energy ?? null,
                    conflicts: player.flow?.conflicts ?? null,
                    iterations: player.iterations,
                    state:
                      player.convergedConflicts !== null
                        ? 'converged'
                        : player.result === 'found'
                          ? 'found'
                          : player.result === 'limit'
                            ? 'limit'
                            : 'moving',
                  }
                : null
            }
            showDistributions={showDistributions}
            onShowDistributions={setShowDistributions}
            onOpenHeat={() => {
              setManualMode(false)
              setSpectralOpen(true)
              setColouring('heat')
              requestAnimationFrame(() =>
                document.querySelector('.spectral')?.scrollIntoView({
                  behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
                  block: 'start',
                }),
              )
            }}
            onCrossCheck={() => changeSettings({ algorithm: 'backtracking', heuristic: true })}
            error={error}
          />
        </main>

        <Experiment
          seriesOptions={seriesOptions}
          maxStepLimit={MAX_STEP_LIMIT}
          version={__APP_VERSION__}
        />

        <footer className="footer">
          <p>
            <strong>{t('footer.disclaimerTitle')}</strong> {t('footer.disclaimer')}
          </p>
          <p className="version">{t('footer.version', { version: __APP_VERSION__ })}</p>
        </footer>
      </div>
    </I18nContext.Provider>
  )
}
