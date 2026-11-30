/**
 * English texts. This dictionary defines the set of keys: every other language must provide
 * exactly these keys (see es.ts). `{name}` marks a placeholder; `**text**` marks bold text.
 */
export const en = {
  // Page
  'app.title': 'Wedding Tables: $P vs NP$',
  'app.intro':
    'Seat every guest so that no two feuding guests share a table. **Checking** a seating plan is always fast. **Finding** one with 2 tables is fast too (there is a trick). With 3 or more tables, the best known methods blow up exponentially. Watch it happen.',
  'app.language': 'Language',
  'app.language.en': 'English',
  'app.language.es': 'Spanish',
  'app.solving': 'Solving without animation…',
  'footer.disclaimerTitle': "What this demo shows, and what it doesn't.",
  'footer.disclaimer':
    'A method running fast on the cases tried here is empirical evidence, not a proof. Use the app to learn how a method works and to try to break it with hard cases; a claim about its worst-case cost needs a separate mathematical proof.',
  'footer.version': 'Wedding Tables v{version} · MIT License',

  // Guests
  'guest.numbered': 'Guest {number}',

  // Algorithms
  'algorithm.propagation.name': 'Propagation (2 tables only)',
  'algorithm.propagation.description':
    'Seats a guest at table 1, pushes their enemies to table 2, their enemies to table 1, and so on. Never undoes anything: polynomial time.',
  'algorithm.backtracking.name': 'Backtracking',
  'algorithm.backtracking.description':
    'Tries every table for each guest and undoes the previous choice when stuck. Works for any number of tables, but can take exponential time.',
  'algorithm.divideAndConquer.name': 'Divide and conquer',
  'algorithm.divideAndConquer.description':
    'Seats forced guests, splits the rest into groups with no feuds between them and solves each group on its own; inside a group it tries every table for a bridge guest that breaks it apart.',
  'algorithm.spectralOrdering.name': 'Spectral ordering',
  'algorithm.spectralOrdering.description':
    'Backtracking that decides guests in the order of the Fiedler eigenvector, so guests close together in the feud graph come one after another. The eigenvectors are computed once beforehand.',
  'complexity.spectralOrdering':
    'Still backtracking: in the worst case it tries $k^n$ combinations. The spectral order is a heuristic with no proven worst-case gain.',
  'algorithm.gradientFlow.name': 'Gradient flow (continuous)',
  'algorithm.gradientFlow.description':
    'Each guest holds probabilities over the tables and flows downhill on an energy that counts feuding pairs sharing a table. Trust it only when it returns a verified plan: when it gets stuck, that says nothing about whether a plan exists.',
  'complexity.gradientFlow':
    'A continuous relaxation with no guarantee: it finds a plan on easy weddings but can settle into a frustrated local minimum on hard ones, and forcing it to always succeed would move the exponential cost into the length of the trajectory or the step size. It is not a decision procedure: “stuck” never means “no seating plan exists”.',
  'algorithm.greedy.name': 'Greedy (template)',
  'algorithm.greedy.description': 'Each guest takes the lowest free table and never moves. Fast but may give up.',

  // Big-O
  'complexity.verify': 'Checking looks at each feuding pair once, so the work grows in step with the number of feuding pairs.',
  'complexity.propagation':
    'Each guest is seated once and each feuding pair is looked at a fixed number of times; nothing is ever undone.',
  'complexity.backtracking':
    'In the worst case it tries every table for every guest, $k × k × … × k = k^n$ combinations, before it can answer.',
  'complexity.bruteForce': 'Each of the $n$ guests can sit at any of the $k$ tables, so there are $k^n$ possible plans.',
  'complexity.divideAndConquer':
    'No better worst-case bound than this is proven for this method in general; it becomes fast when the wedding breaks into small independent groups, because their costs add up instead of multiplying.',
  'complexity.greedy': 'Each guest looks at their enemies once and takes the lowest free table, never undoing.',
  'bigO.legend': '$n$ = guests · $m$ = feuding pairs · $k$ = tables',
  'bigO.polynomial': 'polynomial',
  'bigO.exponential': 'exponential',
  'bigO.noProvenBound': 'no proven bound',
  'bigO.whatTitle': 'What does $O(…)$ mean?',
  'bigO.whatBody1':
    'Big-O notation describes how the number of steps grows as the wedding gets larger, ignoring constant factors.',
  'bigO.whatBody2':
    '$O(n + m)$ means the work grows in proportion to guests plus feuding pairs: twice the wedding, about twice the work. That is polynomial.',
  'bigO.whatBody3':
    '$O(k^n)$ means each extra guest multiplies the work by $k$: with 3 tables, one more guest can triple it. That is exponential.',
  'bigO.whatBody4':
    'The split between polynomial and exponential is the whole point of this demo: it is the difference between $P$ and (as far as anyone knows) $NP$-complete problems.',
  'growth.change': '$n$ {from} → {to}:',
  'growth.grows': '{notation} grows by {delta} steps',
  'growth.shrinks': '{notation} shrinks by {delta} steps',
  'growth.times2': '{notation} doubles',
  'growth.times3': '{notation} triples',
  'growth.times4': '{notation} quadruples',
  'growth.timesN': '{notation} multiplies by {factor}',
  'growth.divided2': '{notation} halves',
  'growth.divided3': '{notation} drops to a third',
  'growth.divided4': '{notation} drops to a quarter',
  'growth.dividedN': '{notation} divides by {factor}',
  'growth.changes': '{notation} goes from {before} to {after}',

  // Controls
  'controls.label': 'Controls',
  'controls.wedding': 'Wedding',
  'controls.imported': 'Imported: **{label}**. Change any setting below to go back to a generated wedding.',
  'controls.guests': 'Guests $n$',
  'controls.tables': 'Tables $k$',
  'controls.difficulty': 'Difficulty',
  'difficulty.easy': 'easy',
  'difficulty.hard': 'hard',
  'difficulty.impossible': 'impossible',
  'controls.structure': 'Structure',
  'structure.random': 'random',
  'structure.clustered': 'clustered',
  'structure.tree': 'tree',
  'controls.seed': 'Seed',
  'controls.newWedding': 'New wedding',
  'controls.method': 'Method',
  'controls.notForTables': '(not for {k} tables)',
  'controls.heuristic': 'Heuristic: fewest free tables first (DSATUR)',
  'controls.stepLimit': 'Step limit',
  'controls.playback': 'Playback',
  'controls.play': 'Play',
  'controls.pause': 'Pause',
  'controls.stepBack': 'Step back',
  'controls.step': 'Step',
  'controls.reset': 'Reset',
  'controls.speed': 'Speed',
  'controls.speedValue': '{rate} steps/s',
  'controls.speedMax': 'max',
  'controls.solve': 'Solve without animation',
  'controls.manualMode': 'Manual mode',
  'controls.manualModeHint': 'Seat guests yourself: click a guest to move them to the next table',

  // Share, import and export
  'share.title': 'Share',
  'share.copyLink': 'Copy link',
  'share.copied': 'Link copied (step {step}).',
  'share.copyPrompt': 'Copy this link:',
  'share.tooLarge':
    'This imported wedding is too large to fit in a link (over 2,000 characters). Export it and share the file instead.',
  'io.title': 'Import / Export',
  'io.import': 'Import wedding…',
  'io.weddingJson': 'Wedding .json',
  'io.weddingCol': 'Wedding .col',
  'io.seatingPlanJson': 'Seating plan .json',
  'io.formats': 'Weddings: JSON or DIMACS .col (the standard graph colouring format).',
  'io.imported': 'Imported {file}.',
  'io.importFailed': 'Could not import {file}: {reason}',
  'io.importedLabel': '{file} ({guests} guests, {feuds} feuding pairs)',
  'io.fromLink': 'from link',

  // Errors raised while reading files and links
  'error.notJson': 'The file is not valid JSON',
  'error.notObject': 'Expected a JSON object',
  'error.guestsList': '"guests" must be a list of names',
  'error.feudsList': '"feuds" must be a list of [guest, guest] index pairs',
  'error.unknownGuest': 'Feuding pair {a}-{b} refers to a guest that does not exist',
  'error.tooManyGuests': 'Too many guests ({count}); the limit is {limit}',
  'error.tooManyFeuds': 'Too many feuding pairs ({count}); the limit is {limit}',
  'error.dimacsHeader': 'Line {line}: expected "p edge <nodes> <edges>"',
  'error.dimacsNodeCount': 'Line {line}: invalid node count',
  'error.dimacsEdgeBeforeHeader': 'Line {line}: edge found before the "p" line',
  'error.dimacsBadEdge': 'Line {line}: invalid edge "{edge}"',
  'error.dimacsMissingHeader': 'Missing "p edge <nodes> <edges>" line',
  'error.linkWedding': 'The wedding in the link is malformed',
  'error.ignoredLinkWedding': 'Ignored the wedding in the link: {reason}',
  'error.invalidPlan': 'Error: "{name}" claims a seating plan, but it fails the check ({reason}).',
  'error.invalidPlanConflicts': '{count} feuding pairs share a table',
  'error.invalidPlanUnseated': 'some guests are not seated',

  // Hall
  'hall.label': 'Hall with {guests} guests and {feuds} feuding pairs',
  'hall.guestAtTable': '{name}: table {table}',
  'hall.guestUnseated': '{name}: not seated',
  'hall.caption': '**Hall.** {guests} guests, {feuds} feuding pairs. A red line joins feuding guests at the same table.',
  'gauge.steps': 'steps',
  'gauge.bound': 'bound',
  'gauge.caption': 'Logarithmic ruler: the black bar is the steps taken so far, the red mark is the bound.',

  // Manual mode
  'manual.title': 'Manual mode',
  'manual.seated': 'Seated {seated} / {total}',
  'manual.conflicts': 'Conflicts:',
  'manual.checked': 'Checked {count} feuding pairs · {notation}',
  'manual.valid': 'Valid seating plan! Checking it was instant; finding it was the hard part.',
  'manual.hint': 'Click guests to change their table. Red lines are feuding guests at the same table.',
  'manual.clear': 'Clear seating',

  // Timeline
  'timeline.title': 'Timeline',
  'timeline.position': 'Step {position} of {total}',
  'timeline.positionSoFar': 'Step {position} of {total} so far',
  'timeline.slider': 'Position in the event log',
  'timeline.truncated':
    'The log keeps only the last {capacity} events: steps before {first} can no longer be revisited (counting goes on).',

  // Counters
  'counters.title': 'Counters',
  'counters.seatedNow': 'Seated now',
  'counters.seatings': 'Seatings',
  'counters.undos': 'Undos',
  'counters.steps': 'Steps',
  'counters.time': 'Time',
  'counters.noResult': 'No result yet',
  'controls.stepSize': 'Step size $dt$',
  'controls.stepSizeLabel': 'Integration step size dt',
  'flow.trustOnlyFound':
    '**Trust it only when it returns a verified plan.** If it gets stuck, that says nothing about whether a plan exists; check that with an exact method before claiming anything.',
  'flow.energy': 'Energy $E$',
  'flow.conflicts': 'Conflicts (argmax plan)',
  'flow.iterations': 'Integration steps',
  'flow.state': 'State',
  'flow.moving': 'still moving',
  'flow.converged': 'converged',
  'flow.found': 'stopped: the argmax plan has no conflicts',
  'flow.limit': 'stopped by the step limit',
  'flow.showDistributions': 'Show each guest’s distribution over the tables',
  'flow.caption':
    'A differential equation, $dp/dt$ downhill on an energy, whose solution carries the number $e$ (each step multiplies by $e^{−dt·∇E}$): it rolls to the bottom on easy weddings and can get trapped on hard ones. The other continuous tool is heat diffusion.',
  'flow.openHeat': 'Open heat diffusion',
  'flow.stuckNote':
    '“Stuck” is not “no seating plan exists”: the flow settled in a frustrated local minimum, and a plan may still exist.',
  'flow.crossCheck': 'Check this wedding with backtracking',
  'hall.flowShare': '{percent}% sure',
  'result.found': 'Seating plan found',
  'result.none': 'No seating plan exists',
  'result.stuck': 'Stuck in a frustrated local minimum (not a proof that no plan exists)',
  'result.limit': 'Step limit reached',
  'counters.splits': 'Splits',
  'counters.largestGroup': 'Largest group solved',
  'counters.depth': 'Current recursion depth',
  'gain.few': '{count} independent groups of {sizes} guests: {formula}',
  'gain.many': '{count} independent groups, the largest with {largest} guests: {formula}',
  'gain.insteadOf': 'instead of',
  'hall.groups': 'Independent groups: {list}',
  'hall.groupsSolving': 'Independent groups: {list}; solving **{letter}**',
  'hall.nested': 'nested splits inside it: {count}',
  'hall.groupItem': '{letter} ({size})',
  'hall.bridgeGuest': 'bridge guest: {name}',
  'counters.possiblePlans': 'Possible seating plans',
  'counters.bound': 'bound',
  'counters.worstCase': 'worst case',
  'counters.boundBar': 'Steps used against the bound, on a logarithmic ruler',
  'counters.everyPlan': 'Trying every plan: {notation}, {kind}',

  // Experiment
  'experiment.title': 'Experiment',
  'experiment.intro':
    'For $n$ = {first}, {second}, … up to the maximum, generate several **hard** weddings per size and count the steps each method takes. On a log scale, exponential growth is a rising straight line and polynomial growth stays nearly flat.',
  'experiment.upTo': 'Up to $n$',
  'experiment.samples': 'Weddings per size',
  'experiment.firstSeed': 'First seed',
  'experiment.stepLimit': 'Step limit per run',
  'experiment.structure': 'Wedding structure',
  'experiment.methods': 'Methods',
  'experiment.seriesLabel': '{name}, {k} tables',
  'experiment.heuristic': 'Use the heuristic where supported',
  'experiment.run': 'Run experiment',
  'experiment.cancel': 'Cancel',
  'experiment.exportCsv': 'Export CSV',
  'experiment.running': 'Running… {done} / {total} runs ({percent}%)',
  'experiment.finished': 'Done: {done} runs.',
  'experiment.cancelled': 'Cancelled after {done} runs.',
  'experiment.failed': 'Failed.',
  'experiment.workerFailed': 'The experiment stopped with an error: {reason}',
  'experiment.scale': 'Scale',
  'experiment.linear': 'Linear',
  'experiment.logarithmic': 'Logarithmic',
  'experiment.placeholder': 'Run the experiment to draw the chart.',
  'experiment.hollow':
    'Hollow points: the median itself hit the step limit, so the real median is at least that high. Those sizes are left out of the fits.',
  'experiment.fitLinear': 'measured $≈ {a}·n$',
  'experiment.fitExponential': 'measured $≈ {c} · {b}^n$',
  'experiment.fitScope': '{fit}, fitted on {sizes} sizes up to $n$ = {maxN}',
  'experiment.noFit': 'no fit: only {sizes} sizes have a median below the step limit (at least {min} are needed)',
  'chart.pointCapped': '{series}, {axis} = {n}: median at least {median} steps ({limited} of {runs} runs hit the step limit)',
  'experiment.fitNote':
    'Fits are measured on random hard weddings. Big-O is a worst-case upper bound, so measured counts are normally well below it. Dashed lines show the fits.',
  'experiment.setup':
    '{series}: before its first step it computes the eigenvectors once (Jacobi method), median {rotations} rotations per wedding, each $O(n)$ operations. That work is counted here, apart: it is not in the steps, the chart or the fit; the time in the CSV (column ms) does include it.',
  'chart.xAxisDegree': 'Average feuding pairs per guest ($d$)',
  'experiment.sweep': 'Vary',
  'experiment.sweep.size': 'guests n (hard weddings)',
  'experiment.sweep.degree': 'difficulty: d = {from} … {to} at n = {n}',
  'experiment.noFitSweep': 'no growth fit in the difficulty sweep',
  'experiment.onlyOneSided': 'Only one-sided methods were run: they have no step chart, see their outcomes below.',
  'flowExp.title': '{series}: where it gets stuck',
  'flowExp.framing':
    'Gradient flow has no meaningful growth rate $b$ and is not a decision procedure: only its verified plans count. Every “stuck” run is cross-checked with an exact method (backtracking with DSATUR, same step limit).',
  'flowExp.chartLabel': 'Share of runs that reach a verified plan, get stuck or hit the step limit',
  'flowExp.yAxis': 'Share of runs',
  'flowExp.legend.found': 'verified plan',
  'flowExp.legend.stuck': 'stuck',
  'flowExp.legend.limit': 'step limit',
  'flowExp.point.found': '{axis} = {x}: {count} of {runs} runs reached a verified plan',
  'flowExp.point.stuck': '{axis} = {x}: {count} of {runs} runs got stuck',
  'flowExp.point.limit': '{axis} = {x}: {count} of {runs} runs hit the step limit',
  'flowExp.col.runs': 'Runs',
  'flowExp.col.found': 'Plan',
  'flowExp.col.stuck': 'Stuck',
  'flowExp.col.limit': 'Limit',
  'flowExp.col.steps': 'Median steps to stop',
  'flowExp.col.missed': 'Stuck, but a plan existed',
  'flowExp.col.noPlan': 'Stuck, no plan exists',
  'flowExp.col.unknown': 'Stuck, undecided',
  'flowExp.col.missRate': 'Missed / weddings with a plan',
  'flowExp.missRateCell': '{missed} / {solvable}',
  'flowExp.summary':
    '**{stuck} of {runs} runs got stuck.** The exact method found a seating plan for **{solvable}** of them (plans the continuous method missed), proved that **{unsolvable}** had none, and left {unknown} undecided within the step limit.',
  'flowExp.missRate': 'On weddings known to have a plan, it missed **{missed} of {solvable}** ({percent}%).',
  'flowExp.howCounted':
    'Median steps to stop counts integration steps of the runs that ended with a plan or stuck. The cross-check runs are not timed and not counted as steps.',
  'chart.label': 'Median steps against number of guests',
  'chart.xAxis': 'Guests ($n$)',
  'chart.yAxis': 'Median steps',
  'chart.yAxisLog': 'Median steps (log scale)',
  'chart.point': '{series}, {axis} = {n}: median {median} steps',
  'chart.pointLimited': '{series}, {axis} = {n}: median {median} steps ({limited} runs hit the step limit)',

  // Spectral view
  'spectral.title': 'Spectral view',
  'spectral.tooLarge': 'This wedding is too large for the spectral view (at most {limit} guests).',
  'spectral.components': 'Connected components',
  'spectral.componentsValue': '{count} (multiplicity of eigenvalue 0 of the Laplacian $L = D − A$)',
  'spectral.fiedler': 'Fiedler value',
  'spectral.fiedlerValue': '$λ_2$ = {value}: the wedding is connected; the larger, the harder to cut in two',
  'spectral.fiedlerZero': '$λ_2$ = 0: the wedding falls apart into separate pieces',
  'spectral.hoffman': 'Hoffman lower bound',
  'spectral.hoffmanValue': '$⌈1 + λ_{max} / (−λ_{min})⌉ = ⌈1 + {top} / {bottom}⌉ = ⌈{raw}⌉$ = **{bound}** tables',
  'spectral.hoffmanNoFeuds': 'no feuding pairs: **{bound}** table',
  'spectral.tables': 'Tables',
  'spectral.tablesKnown': '$k$ = {k} chosen · true minimum $χ$ = **{chromatic}**',
  'spectral.tablesUnknown': '$k$ = {k} chosen · true minimum $χ$ unknown (the search for it hit its step budget)',
  'spectral.verdictTooFew': 'The bound alone proves that $k$ = {k} tables cannot be enough: at least {bound} are needed.',
  'spectral.verdictUnknown': 'At least {bound} tables are needed; the true minimum was not settled within the budget.',
  'spectral.verdictTight': 'Tight here: the bound {bound} equals the true minimum.',
  'spectral.verdictLoose': 'Loose here: the bound says {bound}, the true minimum is {chromatic}.',
  'spectral.cost':
    'Computed once per wedding with the Jacobi method: {sweeps} sweeps, {rotations} rotations (each updates $O(n)$ entries; $O(n^3)$ work per sweep). Polynomial, and not counted as steps.',
  'spectral.colourBy': 'Colour guests by',
  'spectral.colour.tables': 'tables',
  'spectral.colour.cut': 'spectral cut',
  'spectral.colour.heat': 'heat',
  'spectral.manualNote': 'Manual mode keeps the table colours.',
  'spectral.cutSummary':
    'Sign of each guest in the Fiedler eigenvector: {minus} guests on the − side, {plus} on the + side; {crossing} feuding pairs cross the cut (dashed).',
  'spectral.cutZero': '{count} guests sit exactly on the cut (0).',
  'spectral.cutDisconnected': 'With $λ_2$ = 0 the cut only separates pieces that are already apart.',
  'spectral.caveat':
    'These are polynomial-time bounds and hints, not the exact answer: cospectral graphs (same eigenvalues) can need different numbers of tables, so the spectrum does not decide whether a seating plan exists.',
  'spectral.thetaTitle': 'Lovász theta',
  'spectral.thetaBody':
    'The natural strengthening is the Lovász theta function $ϑ$, a bound computed by semidefinite programming that always lies between the clique number and the chromatic number, and is exact for perfect graphs. This demo does not compute it: a semidefinite-programming solver is out of scope.',
  'heat.model':
    'Heat flows along feuding pairs: $x(t) = e^{−tL} x(0)$, computed in the eigenbasis, where each mode with eigenvalue $λ$ decays as $e^{−λt}$.',
  'heat.clickPrompt': 'Click a guest in the hall to drop one unit of heat on them.',
  'heat.play': 'Play diffusion',
  'heat.pause': 'Pause',
  'heat.restart': 'Back to $t$ = 0',
  'heat.time': '$t$ = {t}',
  'heat.timeLabel': 'Diffusion time',
  'heat.source': 'Source: **{name}**. Total heat {total} (it is conserved). Numbers in the guests are percent of the unit.',
  'heat.componentWhole':
    'All {size} guests are connected, so heat tends to $1/|C|$ = {equilibrium}% each (the eigenvalue-0 mode).',
  'heat.componentPart':
    'Heat stays in the source’s connected component of {size} guests and tends to $1/|C|$ = {equilibrium}% each there (its eigenvalue-0 mode); the other {others} guests stay at 0%.',
  'heat.range': 'Colour scale stretched to the current range in that component: {min}% to {max}%.',
  'heat.fiedler':
    'Slowest difference to fade: the sign of heat − $1/|C|$ matches the Fiedler cut of the component for {agree} of {of} guests (up to swapping sides).',
  'heat.caption':
    '$e^{−tL}$ puts the number $e$, the Laplacian and a differential equation, $dx/dt = −Lx$, into one object. It is computed in polynomial time, so like the other spectral tools it gives hints, not the exact seating plan.',
  'hall.cutSide': '{name}: side {side} of the spectral cut',
  'hall.heatValue': '{name}: heat {percent}% of the unit',
}

export type MessageKey = keyof typeof en
export type Messages = Record<MessageKey, string>
