# Wedding Tables: P vs NP

An interactive single-page app that uses wedding seating (graph k-colouring) to show that checking a seating plan is fast, finding one with 2 tables is fast, and finding one with 3+ tables explodes exponentially. Real algorithms run step by step on seeded, reproducible weddings, every answer is independently verified, and measured growth is set against the Big-O bound.

- Repository: https://github.com/ribes03/mesas-np
- Live demo: https://ribes03.github.io/mesas-np/

## Sources of truth

| Topic | File |
|---|---|
| Requirements and acceptance criteria (written in Spanish) | `SPEC.md` |
| Visual design system and tokens | `DESIGN.md`, `.impeccable/design.json` |
| Direction contract for the page | `.impeccable/surfaces/src-app-tsx.md` |
| Product intent, users, brand commitments | `PRODUCT.md` |
| Decisions where SPEC was open, and deviations | `DECISIONS.md` |

When behaviour changes, update SPEC.md so it describes what is built, and record the reason in DECISIONS.md.

## Commands

```bash
npm install
npm run dev       # http://localhost:5173 (WSL2: add -- --host if Windows cannot reach it)
npm test          # Vitest, src/**/*.test.ts
npm run lint      # oxlint
npm run build     # tsc -b && vite build -> dist/ (relative base './', works from any sub-path)
npm run preview   # serve dist/ on http://localhost:4173
```

Publishing: pushing to `main` runs `.github/workflows/pages.yml` (npm ci, npm test, build, deploy to GitHub Pages). Check it with `GH_TOKEN="$(gh auth token --user ribes03)" gh run list -R ribes03/mesas-np --limit 1`.

## Conventions

- Code, identifiers, comments, tests, commit messages and docs are in English. The only non-English files are `SPEC.md` and `src/i18n/es.ts`.
- The UI is bilingual (EN/ES) through `src/i18n`: `en.ts` defines the keys and `es.ts` must match them (TypeScript enforces this). No hard-coded user-visible strings in components, including aria-labels, titles, chart labels and errors. Use `useI18n()`; numbers go through `formatNumber` (Intl, per language).
- Never translate URL parameters, JSON keys, CSV headers/values, DIMACS files, event types or result codes.
- Math notation: real superscripts and italic variables, never `k^n` in visible text. In translated strings, mark math with `$…$` (LaTeX style), rendered by `RichText` / `MathInline` (`src/ui/RichText.tsx`, `src/ui/notation.ts`). Where markup is impossible (select options, tooltips, aria-labels, document title) use `toPlainText()`, which emits Unicode superscripts (O(kⁿ)).
- The UI term for m is "feuding pairs" in English, with the matching Spanish term in `es.ts`. Code identifiers (`Feud`, `feuds`) and the JSON key `feuds` stay unchanged.
- No dependencies beyond those in SPEC.md (Vite, React, TypeScript, Vitest, plus the template's oxlint). Fonts are self-hosted files, not npm packages.
- Algorithms are pure generators (`function*`) that emit `seat` / `unseat` / `conflict` / `done` events, registered in `src/algorithms/registry.ts`. Each declares `id`, `nameKey`, `descriptionKey`, `supports(k)` and a mandatory `complexity` (`notation`, `kind`, `explanationKey`, `evaluate`). Copy `src/algorithms/TEMPLATE.ts` to add one; nothing in `src/ui/` needs to change.
- Every verdict is checked by `src/algorithms/verify.ts`; a claimed plan that fails shows a visible error.
- Algorithms in the registry: propagation (k = 2), backtracking (optional DSATUR heuristic) and divide and conquer (`divideAndConquer.ts`). Divide and conquer also emits `split` / `enterGroup` / `leaveGroup` / `join` / `bridge` events (`emitsSplits: true`); a failing branch must `unseat` everything it seated (LIFO). The player reverts every event on the timeline and ignores unknown event types.
- Spectral view (`src/model/spectral.ts`, `src/ui/SpectralPanel.tsx`, `src/ui/HeatDiffusion.tsx`): Laplacian, own Jacobi eigensolver, components, Fiedler value/cut, Hoffman bound, heat e^(−tL); capped at 120 guests (`SPECTRAL_MAX_GUESTS`) because Jacobi is O(n³) per sweep. Spectral ordering (`spectralOrdering.ts`) is backtracking in Fiedler order; its eigendecomposition is reported by `setupCost`, never counted as steps (CSV column `setup`).
- Gradient flow (`gradientFlow.ts`): continuous, one-sided (`oneSided: true`). It ends `found`, `stuck` or `limit`, never `none`; `stuck` must never be shown or described as "no seating plan exists" (only a verified plan from it can be trusted). Emits `flow` (energy, conflicts, distributions as bytes) and `converged`. The Experiment charts its outcomes and cross-checks every stuck run with backtracking (CSV `cross_check`); it can also sweep the average degree.
- Experiment stress test: n up to 400 (`EXPERIMENT_MAX_N`; the hall stays at 60) with chosen range, step, samples, step limit and size-sweep degree. Methods that use the heuristic appear twice in the series list (plain and `+dsatur`; CSV label `backtracking+dsatur k=3`). `Algorithm.maxGuests` (spectral ordering: 120) skips a series above it; `stopAfterWall` skips a series after two capped medians in a row. The wall is the first size whose median is capped (`findWall`); fits use only sizes below it. `hardnessPeak` summarises degree sweeps. Every `none` of an exact method is re-run by `negativeCheckerFor` (divide and conquer, or backtracking+DSATUR for divide and conquer; CSV `negative_check`); a `found` there is a disagreement and is shown as an error.
- Wedding `structure`: `random` (default, must keep generating exactly the old weddings; a fingerprint test guards it), `clustered`, `tree`. Only non-default values go into the URL.
- Layers talk only through events: `model/` + `algorithms/` (pure TS) -> `player/` (state, bounded 300,000-event log) -> `ui/` (draws state, never imports algorithms; `App.tsx` passes option lists).

## Design direction

- "Semi-log paper": typeset mathematics; STIX Two Text self-hosted in `src/assets/fonts` (OFL), italic variables, small caps labels, tabular figures.
- Black ink on a cool white sheet, square corners, 1px rules, no cards or shadows, no chalkboard or antique-paper costume.
- Green ruling only where there is data (log ruler, chart grid, section heads); red reserved for conflicts and exponential growth.

## GitHub rules

- This repository belongs to the account `ribes03`. Another account, `juanri-unops`, may be in use at the same time on this machine.
- Never run `gh auth switch`, `gh auth login`, `gh auth logout` or `gh auth setup-git`. Never use `git config --global` or edit ~/.gitconfig, ~/.ssh/config or the credential manager.
- Pass the token per command: `GH_TOKEN="$(gh auth token --user ribes03)" gh ...`. Pushing over HTTPS uses the repo-local credential helper already set in `.git/config`; the commit identity is also local to this repo.
- Run `gh auth status` at the end of a task and confirm the active account did not change.

## Operations

- Stop local dev / preview / static servers one by one (by PID) and confirm each port no longer answers before publishing.
- Design scratch files (`.impeccable/mocks/`, `review/`, `questions/`, `build/`) and `.playwright-mcp/` are git-ignored.

## Current status (2026-12-01, stress test added)

All 25 acceptance criteria in SPEC.md were verified (16–25: divide and conquer, structures, the spectral view, gradient flow and the stress test, by their tests plus browser checks of the panel, the cut, heat playback, reduced motion, the flow's pies/counters/stuck note, its Experiment outcomes, the wall table and 10× comparison, the peak summary, the negative re-check table, a 100–400 run that cancels in under 0.2 s, and long measurements recorded in DECISIONS.md):
1 dev server loads without console errors; 2 `npm test`; 3 propagation n=40 k=2 in ~60 ms; 4 hard n=40 k=3 seed 3 gives ~2.5 million undos; 5 no long task during playback (production ~35 ms, development 38–67 ms largest gap), pause and step respond; 6 build clean; 7 timeline back/forward redraws the hall; 8 a copied link reopened in a fresh page reaches the same final counters; 9 `.col` export/import gives the same verdict (UI and tests); 10 preview and a nested sub-folder copy work (fonts and Web Worker included); 11 registering TEMPLATE.ts shows it in the selector and the Experiment with no UI change; 12 no Spanish outside SPEC.md and es.ts; 13 Big-O notation, kind, evaluated bound and fits shown (fits skip sizes whose median hit the step limit and need at least 4 sizes); 14 EN/ES switch keeps the run and puts `lang` in the link; 15 no `^` in visible text in either language.

Also checked visually: keyboard focus rings (2px ruling-green outline, 2px offset, on every control reached with Tab) and the green "Seating plan found" stamp (easy difficulty).

Not verified: opening the app from the Windows browser over WSL2, and a real private window (a fresh automated page was used).

Known issues:
- (investigated) A one-off 449 ms gap in `npm run dev` did not reproduce: 9 runs show no long task during playback (largest gap 38–67 ms, before the redesign 50–56 ms). Details in DECISIONS.md.
- (fixed) Colours are CSS tokens; src/ui/designTokens.test.ts guards against literals.
- (fixed) Crowded halls set guest names radially; checked free of overlaps for n = 4 to 60 in both languages.
