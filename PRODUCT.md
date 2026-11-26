# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Students exploring on their own, on a laptop, at their own pace, reading the explanations. They want to understand the difference between checking and finding a solution, and between polynomial and exponential growth, by watching it rather than reading it.

## Product Purpose

An interactive teaching page that uses wedding seating (graph k-colouring) to show that checking a seating plan is always fast, finding one with 2 tables is fast, and finding one with 3 or more tables explodes exponentially with the best known methods. Success: the student sees the jump from polynomial to exponential, can reproduce any case by link, and can try to break a method with hard instances.

## Positioning

The mechanism is shown, not claimed: real algorithms run step by step on a seeded, reproducible instance, every answer is checked by an independent verifier, and the measured growth is fitted and set against the Big-O bound.

## Operating Context

- Single-page static site (Vite + React + TypeScript), deployed to GitHub Pages; no backend.
- Shareable links reproduce the exact wedding and timeline position.
- Weddings import/export as JSON and DIMACS `.col`; experiments export as CSV.
- UI in English and Spanish; URL parameters, file contents and CSV are never translated.

## Capabilities and Constraints

- Hall drawn in hand-made SVG; no UI, graph or chart libraries; only Vitest beyond the scaffold.
- Controls, counters, timeline, manual mode, Experiment (Web Worker), Big-O displays and the bilingual UI must all keep working.
- Repository text is English, except `SPEC.md` and `src/i18n/es.ts`.

## Brand Commitments

- Name: "Wedding Tables: P vs NP" (its Spanish title lives in `src/i18n/es.ts`).
- Visual constraint stated by the owner: elegant and "very mathematical", in the sense of the rigour of a scientific text (impeccable notation, well-set formulas, precise and sober). Exponents are set as true superscripts (kⁿ, 3⁴⁰, 10¹⁴), never `k^n`.
- Must not look like a costume: no forced blackboard, chalk or antique-paper decoration.

## Evidence on Hand

- Real behaviour only: all counts, bounds and fits come from the running algorithms. No invented users, testimonials or benchmarks.
- `docs/screenshot.png` is a capture of the app.

## Product Principles

1. Show the mechanism; never just assert it.
2. Every number is reproducible and checkable.
3. Notation is exact: what the page writes is what a mathematician would write.
4. Polynomial versus exponential is the story; everything else supports it.

## Accessibility & Inclusion

Colour is never the only signal (table numbers on nodes, text results). Keep keyboard access and screen-reader labels in both languages.
