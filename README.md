# Wedding Tables: P vs NP

An interactive page that uses wedding seating to show the difference between **checking** a solution and **finding** one, and between polynomial and exponential growth.

**Live demo:** https://ribes03.github.io/mesas-np/

The interface is available in **English and Spanish**: use the EN / ES switch in the header, or open the demo with `?lang=es` (Spanish) or `?lang=en` (English). The first visit follows your browser language.

![Screenshot: the hall with guests on a circle, the controls on the left and the counters on the right](docs/screenshot.png)

## What it is

There are `n` guests and a list of **feuds**: pairs of guests who must not share a table. There are `k` tables, with no limit on chairs. Is there a seating plan in which no feuding pair shares a table?

This is graph k-colouring: guests are nodes, feuds are edges, tables are colours.

- **Checking** a seating plan is always fast: look at each feud once, `O(m)`.
- **Finding** a plan with **2 tables** is fast too: seat someone, push their enemies to the other table, and so on (propagation, `O(n + m)`).
- **Finding** a plan with **3 or more tables** is NP-complete. The backtracking search shown here can take `O(k^n)` steps, and no known method avoids exponential growth in the worst case.
- **Divide and conquer** shows where structure helps: whenever the guests still unseated fall into groups with no feuds between them, each group is solved on its own and the costs add up instead of multiplying (kᵃ + kᵇ instead of kᵃ⁺ᵇ). Inside a group it seats forced guests and tries every table for a *bridge guest* that breaks the group apart. No better worst-case bound is proven for it in general; it is fast when the wedding breaks into small independent groups, and slower than plain backtracking when backtracking happens to need no undos (for example easy weddings, where its own bookkeeping costs more).
- **Gradient flow (continuous)** does not search at all: each guest holds probabilities over the tables and flows downhill on an energy (the feuding pairs' chance of sharing a table). It finds plans on easy weddings and gets stuck in frustrated local minima on hard ones. **It is not a decision procedure: trust it only when it returns a verified plan.** A "stuck" result says nothing about whether a plan exists; the app labels it apart from "No seating plan exists" and offers to check the wedding with backtracking.
- **Spectral ordering** is backtracking that decides guests in the order of the Fiedler eigenvector of the feud graph's Laplacian. It is still `O(k^n)`: the order is a heuristic with no proven worst-case gain.

The page lets you *see* that jump: the steps of the 3-table search grow along a straight line on a log scale, while the 2-table method stays almost flat.

## The screen

- **Header.** EN / ES language switch. Below it, a bar that is always visible, with the legend `n = guests · m = feuding pairs · k = tables` and a "What does O(…) mean?" note.
- **Controls (left).** Guests (4–60), tables (2, 3, 4), difficulty (easy / hard / impossible), wedding structure (random / clustered / tree), seed and *New wedding*. Method (each one shows its Big-O, a polynomial/exponential badge and a one-line reason), the DSATUR heuristic and a step limit. Play, Pause, Step, Step back, Reset, speed, and *Solve without animation*. Manual mode. *Copy link*, and import/export.
- **Hall (centre).** Guests on a circle, in their table's colour and with the table number; grey means not seated yet. Feuding pairs are thin lines, red and thick when both guests share a table. In manual mode you click a guest to move them to the next table, and every click runs the checker ("Checked 94 feuding pairs · O(m)").
- **Timeline.** Drag through the event log to go backwards and forwards (the last 300,000 events are kept).
- **Counters (right).** Seated now, seatings, undos, steps, time and result. Below them, the method's bound worked out for this wedding (for example "bound O(n + m) = 40 + 94 = 134" or "worst case O(kⁿ) = 3⁴⁰ ≈ 1.22 × 10¹⁹"), drawn on a strip of semi-log paper (a log ruler from 10⁰ to the bound, with the steps so far as a black bar and the bound as a red mark), and the size of the search space kⁿ. For divide and conquer, three more counters (splits, largest group solved, current recursion depth) and a line with the gain of the latest split, e.g. "3 independent groups of 4, 5 and 10 guests: 3⁴ + 3⁵ + 3¹⁰ = 59,373 instead of 3¹⁹ = 1,162,261,467". While a split is active the hall outlines each independent group, letters its members and marks the bridge guest with a diamond.
- **Gradient flow in the hall and counters.** Each guest is drawn as a small pie of table colours (its probabilities), which becomes a solid disc as one table wins; the winning table's number stays on the node. The counters add the energy, the conflicts of the argmax plan, the integration steps and whether the flow is still moving, has converged (stuck) or stopped with a plan. A step size `dt` appears in the controls for this method.
- **Spectral view (under the hall, closed by default).** Read off the spectrum of the Laplacian L = D − A, computed with a self-contained Jacobi eigensolver: connected components (multiplicity of eigenvalue 0), the Fiedler value λ₂, the Hoffman lower bound ⌈1 + λ_max / (−λ_min)⌉ on the number of tables next to k and, when the search for it finishes within its budget, the true minimum. The hall can be coloured by the **spectral cut** (sign of each guest in the Fiedler vector, two shades plus a + / − mark; feuding pairs that cross it are dashed) or by **heat**: click a guest to drop one unit of heat and play e^(−tL), computed in the eigenbasis; heat settles to 1/|C| inside each connected component and the last difference to fade follows the Fiedler cut. Polynomial-time bounds and hints, never the answer (cospectral graphs can need different numbers of tables); a note explains the Lovász theta bound, which the demo does not compute. The animation never starts by itself and jumps to the end under reduced motion. Weddings above 120 guests (only possible by import) are not analysed.
- **Experiment (below).** Median steps against `n` on many hard weddings, run in a Web Worker, with a linear or log scale, fitted growth (`≈ a·n`, `≈ c · b^n`) and CSV export.

## Running it

Requires Node.js 20 or newer (developed with Node 22).

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # Vitest unit tests
npm run build      # static site in dist/
npm run preview    # serve dist/ locally
```

On WSL2, keep the project on the Linux file system (e.g. `~/projects/mesas-np`). If `http://localhost:5173` does not open from Windows, run `npm run dev -- --host` and use the network address Vite prints.

`dist/` uses relative paths (`base: './'`), so it works from any sub-folder of any static server, including GitHub Pages. Pushing to `main` runs `.github/workflows/pages.yml`, which runs the tests, builds the site and publishes it.

## Sharing and reproducing

- **Copy link** puts the whole state in the URL: `n`, `k`, `difficulty`, `seed`, `algorithm`, `heuristic`, `lang`, the timeline position `step`, the gradient-flow step size `dt` (when not 0.5) and, when used, the spectral view (`spectral=1`, `color=cut|heat`, `heat` = source guest from 0, `heatTime`). Anyone who opens it sees the same wedding at the same step, and pressing Play gives the same final counters.
- An **imported** wedding is encoded in the `#wedding=` fragment if it fits in 2,000 characters; otherwise the page asks you to share the file.
- **Weddings** can be exported and imported as JSON or **DIMACS `.col`** (`p edge n m`, then `e u v` lines, nodes from 1), the standard format of graph-colouring benchmarks, so you can compare with external solvers or load published instances.
- **Seating plans** that were found can be exported as JSON.

URL parameters, file contents and CSV columns are never translated, so links and files work the same in both languages.

## Wedding structures

- **random** (default): feuds chosen uniformly among all pairs, the original generator. Old links and seeds give exactly the same weddings.
- **clustered**: several groups of consecutive guests with many feuds inside each group and only a few between groups; divide and conquer can solve the groups separately.
- **tree**: feuds form a random tree plus a few extra pairs (none on easy).

The structure is part of the link (`structure=clustered` or `tree`) and can be chosen in the Experiment.

## Reproducing an experiment

1. In **Experiment**, choose the range of `n` (from, up to, step; up to 400 guests, while the hall stops at 60), the average degree of the size sweep (4.7 = hard), the number of weddings per size, the first seed, the step limit per run, the wedding structure and the methods. Methods that can use DSATUR are listed twice (with and without it), so both run on the same weddings.
2. Click **Run experiment**. It runs in a Web Worker, so the page stays responsive; you can cancel at any time, and after the first size it shows a rough estimate of the time left. By default a method stops being run once its median hits the step limit at two sizes in a row, and spectral ordering is never run above 120 guests (its eigendecomposition cap).
3. Click **Export CSV**. The `#` lines at the top record the app version and every parameter, then come the rows `n,seed,algorithm,structure,events,undos,splits,setup,ms,result,capped,degree,iterations,cross_check,negative_check`. `setup` is one-off work before the first step (the Jacobi rotations of spectral ordering's eigendecomposition, 0 for the other methods): it is never in `events`, the chart or the fits, and the page shows its median separately; `ms` includes its time. `degree` is the wedding's average degree, `iterations` the gradient flow's integration steps, `cross_check` the exact method's verdict on each `stuck` run (`found` means a plan existed and the flow missed it), and `negative_check` the verdict of an independent exact method on each `none` (`none` agrees, `limit` could not be checked, `found` would be a disagreement).

**The wall.** For each step-based method the page marks the wall, the smallest `n` whose median run hits the step limit, on the chart and in a table ordered by reach ("finishes up to n ≈ X at this step limit"). The fit of `b` uses only the sizes below the wall and shows that range. The wall belongs to the chosen limit, not to the method: a larger limit moves it a little and never removes it. The table extrapolates what a 10× limit would buy if the fit held (Δn ≈ ln 10 / ln b), and a re-run with another limit shows the measured shift.

**Negatives re-checked.** Every "no seating plan" of an exact method is re-run with an exact method that shares no search code with it (divide and conquer for the backtracking family and propagation; backtracking with DSATUR for divide and conquer). The page counts confirmed, unchecked (the checker hit the limit) and disagreements; a disagreement is shown as an error with a link to the wedding.

Measured (random d = 4.7, 10 weddings per size, 3 tables, 5 M steps): plain backtracking hits the wall at n = 40, spectral ordering at 56, divide and conquer at 190, backtracking with DSATUR at 350. With 50 M steps: 48, still 56 (then 64), 240, and no wall up to 400 for DSATUR. 1,067 "no plan" verdicts were re-checked: 910 confirmed, 157 not checkable within the limit, 0 disagreements. Details in DECISIONS.md.

The Experiment can also **vary the difficulty** instead of the size: n fixed at the chosen maximum and average degree d = 2, 2.25, …, 7, which shows the hardness peak near 4.7. The page names each method's peak and how steeply the median climbs to it and falls after it, and compares with the previous sweep at another n. Gradient flow gets no growth fit; it gets its own chart and table of outcomes (verified plan / stuck / step limit) with the cross-check counts.

Wedding `i` of each size uses seed `firstSeed + i` and average degree 4.7 (the "hard" setting). With the same parameters, every column except `ms` is identical on any machine.

## Adding your own algorithm

1. Copy `src/algorithms/TEMPLATE.ts` to a new file and give it a new, stable `id`.
2. Write `run(wedding, k, options)` as a generator that yields `seat`, `unseat`, `conflict` and finally `done` events (and, if it splits the wedding, `split`, `enterGroup`, `leaveGroup`, `join` and `bridge`, with `emitsSplits: true`). It must not depend on React.
3. If the method does one-off work before its first step (like an eigendecomposition), report it with the optional `setupCost(wedding)`; it is shown apart from the steps.
4. Fill in `complexity` (`notation`, `kind`, `explanationKey`, `evaluate`). For a method with no proven bound, use notation `"unknown"` and kind `'exponential'`.
5. Add the texts for `nameKey`, `descriptionKey` and `complexity.explanationKey` to `src/i18n/en.ts` and `src/i18n/es.ts` (TypeScript reports any key missing from `es.ts`).
6. Add one line to `ALGORITHMS` in `src/algorithms/registry.ts`.
7. Run `npm test`: the shared tests check that every plan it reports as found passes `verify`.

The method selector, the animation, the counters and the Experiment pick it up without any change in `src/ui/`. Whatever a method claims, the page checks its answer with the independent `verify`, and shows a visible error if a claimed plan is wrong.

## Project layout

```
src/
  model/        types, seeded generator (mulberry32), JSON/DIMACS formats, URL state, spectral tools (Laplacian, Jacobi, Hoffman, heat)
  algorithms/   verify, propagation (twoTables), backtracking, divide and conquer, spectral ordering, gradient flow, chromatic number, Big-O helpers, registry, TEMPLATE
  player/       turns events into hall state and counters; bounded event log for going back
  experiment/   experiment runner, curve fits, Web Worker
  i18n/         en.ts (defines the keys), es.ts, t() and the language context
  ui/           Hall (SVG), Controls, Counters, Timeline, spectral view, heat diffusion, Experiment and chart
  App.tsx       wires everything together
```

The three layers only talk through events: algorithms emit them, the player applies them, the view draws the player's state. Design choices made where the specification was open are listed in [DECISIONS.md](DECISIONS.md).

## What the demo shows, and what it doesn't

A method running fast on the cases tried here is **empirical evidence, not a proof**. The app is for learning how a method works and for trying to break it with hard cases. A claim about a method's worst-case cost needs a separate mathematical proof. Big-O figures on the page are worst-case upper bounds; the counts measured on random weddings are normally far below them.

## Design

The page is set like a scientific text on semi-log paper: STIX Two Text with italic variables and true superscripts (kⁿ, 10¹⁴), black ink on a white sheet, green ruling only where there is data, and red reserved for clashes and exponential growth. On semi-log paper an exponential is a straight line, which is exactly what the Experiment chart shows. The design system is described in [DESIGN.md](DESIGN.md).

## License

[MIT](LICENSE). The bundled STIX Two Text fonts are under the SIL Open Font License ([src/assets/fonts/OFL.txt](src/assets/fonts/OFL.txt)).
