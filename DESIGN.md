---
name: "Wedding Tables: P vs NP"
description: "An interactive lesson on polynomial versus exponential growth, set on semi-log graph paper."
colors:
  sheet: "#fbfbf9"
  ink: "#16181b"
  ink-2: "#3c4046"
  muted: "#5b6067"
  hair: "#d9dbd5"
  ruling: "#1f7a5a"
  ruling-soft: "#9cc7b3"
  ruling-faint: "#d5e7dd"
  signal: "#c8402a"
  ochre: "#8f620f"
  field: "#ffffff"
  feud: "#a4aaa3"
  ink-hover: "#2c3036"
  selection: "#cfe4d9"
  table-unseated: "#dcded9"
  table-1: "#e3a33a"
  table-2: "#2b5fb4"
  table-3: "#2f8f6a"
  table-4: "#8a4f9e"
  table-5: "#b5652b"
  table-6: "#4f6d7a"
  cut-minus: "#e6dcc2"
  cut-plus: "#3f5068"
  heat-0: "#f2f1ec"
  heat-1: "#efdfb8"
  heat-2: "#e4c47e"
  heat-3: "#d3a04a"
  heat-4: "#ac7623"
  heat-5: "#7f5314"
  heat-6: "#4f330a"
typography:
  display:
    fontFamily: "'STIX Two Text', 'STIX Two', Cambria, 'Times New Roman', serif"
    fontSize: "2.1rem"
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: "-0.01em"
    fontFeature: "lnum, tnum"
  headline:
    fontFamily: "'STIX Two Text', 'STIX Two', Cambria, 'Times New Roman', serif"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: 1.5
    letterSpacing: "0.07em"
    fontFeature: "lnum, tnum, c2sc, smcp"
  title:
    fontFamily: "'STIX Two Text', 'STIX Two', Cambria, 'Times New Roman', serif"
    fontSize: "1.25rem"
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: "lnum, tnum"
  body:
    fontFamily: "'STIX Two Text', 'STIX Two', Cambria, 'Times New Roman', serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: "lnum, tnum"
  label:
    fontFamily: "'STIX Two Text', 'STIX Two', Cambria, 'Times New Roman', serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: "lnum, tnum"
  caption:
    fontFamily: "'STIX Two Text', 'STIX Two', Cambria, 'Times New Roman', serif"
    fontSize: "0.78rem"
    fontWeight: 400
    lineHeight: 1.4
    fontFeature: "lnum, tnum"
  stamp:
    fontFamily: "'STIX Two Text', 'STIX Two', Cambria, 'Times New Roman', serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.5
    letterSpacing: "0.06em"
    fontFeature: "lnum, tnum, c2sc, smcp"
rounded:
  none: "0px"
spacing:
  xs: "0.25rem"
  sm: "0.5rem"
  md: "0.75rem"
  lg: "1rem"
  gutter: "1.6rem"
  page: "2rem"
components:
  button:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "0.3rem 0.8rem"
  button-disabled:
    textColor: "{colors.muted}"
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.sheet}"
    rounded: "{rounded.none}"
    padding: "0.3rem 0.8rem"
  button-primary-disabled:
    backgroundColor: "{colors.hair}"
    textColor: "{colors.muted}"
  segmented-option:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "0.24rem 0.35rem"
  segmented-option-active:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.sheet}"
  input-field:
    backgroundColor: "{colors.field}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "0.28rem 0.5rem"
  result-stamp-found:
    textColor: "{colors.ruling}"
    typography: "{typography.stamp}"
    rounded: "{rounded.none}"
    padding: "0.25rem 0.7rem"
  result-stamp-none:
    textColor: "{colors.signal}"
    typography: "{typography.stamp}"
    rounded: "{rounded.none}"
    padding: "0.25rem 0.7rem"
  result-stamp-limit:
    textColor: "{colors.ochre}"
    typography: "{typography.stamp}"
    rounded: "{rounded.none}"
    padding: "0.25rem 0.7rem"
  result-stamp-pending:
    textColor: "{colors.muted}"
    typography: "{typography.stamp}"
    rounded: "{rounded.none}"
    padding: "0.25rem 0.7rem"
  complexity-badge:
    textColor: "{colors.ruling}"
    typography: "{typography.caption}"
    rounded: "{rounded.none}"
    padding: "0 0.4rem"
---

# Design System: Wedding Tables: P vs NP

## Overview

**Creative North Star: "Semi-Log Laboratory Paper"**

The page is a sheet of semi-log graph paper. On that paper an exponential is a straight line, and the whole surface is ruled to make that one fact legible. A cool near-white sheet carries black ink; a green printed ruling appears only where measurement happens (the log gauge, the chart grid, the section marks); one red signal marks clashes, exponential cost and failure. Everything is set in one serif, STIX Two Text, with mathematics typeset the way a paper would set it: italic variables, upright operators, true superscripts.

The density is that of a scientific text or a timetable, not a dashboard. Hierarchy comes from weight, small capitals and rules rather than from size; there is one modest type scale and almost every element sits between 0.78rem and 1.25rem. Surfaces are flat and square; 1px ink and hairline rules divide the page into columns and sections, and nothing floats. The hall drawing owns the centre column; controls and counters flank it.

It is mathematical without being a costume: no blackboard, chalk or antique-paper texture. The only decoration is the ruling itself, and it always measures something.

**Key Characteristics:**
- One serif family throughout, lining tabular figures everywhere.
- Mathematics typeset properly: italic variables, real superscripts, upright Big-O.
- Green ruling ink reserved for measurement and section marks; one red signal.
- Square corners, 1px rules, no shadows, no cards.
- Outcomes stamped in a ruled cell, coloured by their meaning.

## Colors

A cool, nearly colourless sheet and ink, with a printed green ruling and a single red signal; saturated colour belongs to data (tables and series), not to chrome.

### Primary
- **Ruling Green** (`ruling`): the printed ink of graph paper. Section heads, major ticks of the log gauge, the focus ring, informational notes, the disclosure link in the legend bar, the polynomial badge and the solution-found stamp.
- **Soft Ruling** (`ruling-soft`): minor ticks on the log gauge, major grid lines of the chart, the border of the empty-chart placeholder.
- **Faint Ruling** (`ruling-faint`): minor chart grid lines and the placeholder grid; the lightest printed line.

### Secondary
- **Signal Red** (`signal`): the one alarm. Feuding guests seated together (2.6 stroke in the hall), the exponential badge, the bound mark and its tag on the log gauge, the no-solution stamp, warnings and error boxes. It is also the backtracking series colour in the Experiment chart.

### Tertiary
- **Ledger Ochre** (`ochre`): the step-limit-reached stamp only; a caution that is neither success nor failure.

### Neutral
- **Cool Sheet** (`sheet`): page background, sticky legend bar background, text on ink-filled controls, the knocked-out stroke around hall nodes.
- **Ink** (`ink`): body text, all control borders, primary and active fills, range tracks and thumbs, chart axes, the step bar on the log gauge, heavy section rules (header, counters on tablet, Experiment, footer).
- **Secondary Ink** (`ink-2`): field labels, captions, notes, guest names, chart tick labels, counter terms.
- **Muted Graphite** (`muted`): disabled text, gauge decade labels, pending stamp, placeholder copy, version line.
- **Hairline** (`hair`): column dividers, section dividers, counter row rules, disabled borders, the progress-bar track.
- **Field White** (`field`): the inside of number inputs and selects, a shade brighter than the sheet.

### Data palette
- **Table fills** (`table-unseated`, `table-1` to `table-6`): grey for unseated, then ochre, blue, green, plum, rust, slate. Fills on dark tables carry a white numeral, the two light fills carry an ink numeral. Every node also shows its table number, so colour is never the only signal. Indices beyond six cycle through `table-1` to `table-6`.
- **Experiment series** cycle in this order: blue (`table-2`), red (`signal`), plum (`table-4`), ochre (`ochre`), ink (`ink`), slate (`table-6`). Measured series are 2px solid lines with 3.25 radius dots; fits are 1.25px dashed (5 4) in the same colour and stop at the largest size they were fitted on; a size whose median hit the step limit is drawn as a hollow sheet-filled dot.
- **Spectral cut** (`cut-minus`, `cut-plus`): a light sand and a dark slate for the two sides of the Fiedler cut; the node carries − or + (0 for a guest exactly on the cut), in ink on the light side and white on the dark side, so the sides never rest on colour alone.
- **Heat scale** (`heat-0` to `heat-6`): one sequential ramp from a near-white sheet tone through ochre to a deep brown; no red (red stays the signal) and no green (green is ruling ink). Levels are stretched to the current range inside the source's component; the node carries the heat in percent of the unit (ink numeral on steps 0–3, white on 4–6), and the source guest has a dotted ink ring.
- **Utility colours** (`field` white for inputs and numerals on dark fills, `feud` pale grey for feud lines, `ink-hover` for the primary button hover, `selection` for text selection, `veil` for the solving overlay, `scrollbar`): all defined in `:root` next to the palette.
- **Tokens only.** Every colour is a CSS custom property defined once in the `:root` block of `src/index.css`. Components and the rest of the stylesheet use `var(--…)` (in SVG through `style`, since `var()` is not reliable in presentation attributes). `src/ui/designTokens.test.ts` fails on any colour literal in `src/ui`, `App.tsx`, or in CSS outside `:root`.

### Named Rules
**The Ruling Ink Rule.** Green is printed ink: it marks measurement (gauge, grid), structure (section heads) and correctness (found, polynomial, focus). It never fills a button or a surface.

**The One Signal Rule.** Red means one thing: something blows up or clashes. Clash lines, exponential cost, the bound, no solution, errors. Never use it for emphasis or decoration.

**The Data Owns Colour Rule.** Saturated hues belong to tables and series. Chrome stays ink, sheet and hairline.

## Typography

**Display Font:** STIX Two Text (with STIX Two, Cambria, Times New Roman, serif)
**Body Font:** STIX Two Text
**Label Font:** STIX Two Text, in all small caps for labels

**Character:** a scientific-text serif whose italic is a real mathematical italic, so prose and formulas share one voice. Four self-hosted cuts only: Regular, Italic, Semibold, Semibold Italic (400 and 600). The root size is 16.5px and every rem in the scale is relative to it.

### Hierarchy
- **Display** (600, 2.1rem, 1.15, -0.01em; 1.6rem on phones): the page title only, with the class names in italic.
- **Headline** (600, 1rem, all small caps, 0.07em, ruling green): section heads (Wedding, Playback, Method, Counters, Timeline, Experiment).
- **Title** (400, 1.25rem): the complexity line beside its badge, the hall overlay message (italic).
- **Body** (400, 1rem, 1.5): explanatory prose, legend definitions, counter rows. Measure capped at 68 to 80ch (72ch in the masthead).
- **Label** (400, 0.875rem): field labels with their value right-aligned in 600 ink, notes, captions, legend and toolbar text.
- **Caption** (400, 0.78rem, 1.4): growth notes and the log gauge caption; badges at this size in 600 small caps.
- **Stamp** (600, 1.25rem, all small caps, 0.06em): result cells; 1rem inside manual mode.

### Named Rules
**The Rank-Without-Size Rule.** Rank by weight, small capitals and rules, not by size. Nothing between the 2.1rem title and 1.25rem exists.

**The Typeset Mathematics Rule.** Translated strings carry math in `$…$` runs. Inside a run, single Latin letters and short capital class names (P, NP) are italic variables, the O of Big-O stays upright, and `^x` or `^{…}` becomes a real superscript (0.7em, raised 0.55em in HTML; 0.72em with a -0.45em shift in SVG). `**…**` is bold. Never print a caret exponent.

**The Plain-Text Fallback Rule.** Where markup cannot live (document title, select options, aria-labels, SVG titles), pass the string through the plain-text converter, which strips the markers and maps exponents to Unicode superscripts.

**The Tabular Figures Rule.** Lining tabular numerals are set on the root; every counter, reading and tick aligns digit for digit.

## Layout

A centred sheet, max 1480px wide, padded 1.6rem 2rem 2.5rem (1.1rem 1rem 2rem on phones).

- **Masthead:** title and the language segmented switch on one baseline; a 72ch lede below.
- **Legend bar:** a full-bleed sticky strip at the top of the viewport, ink rule above and hairline below, holding the definitions of n, m, k and a disclosure for the Big-O explanation. It bleeds to the page edge via negative margins equal to the page padding.
- **Three columns (above 1180px):** controls 290px, stage fluid, counters 320px; separated by hairline vertical rules with 1.6rem gutters. The stage (hall, timeline, manual panel) and counters stick at 3.6rem below the top, and the hall SVG is capped at max(420px, 100vh minus 22rem).
- **Two columns (761 to 1180px):** controls 280px plus stage; counters drop below as a full-width grid of 260px-minimum columns under an ink rule.
- **One column (760px and below):** controls and stage dissolve into a single story order: wedding settings, hall, playback, manual mode with its panel, timeline, counters, method, share. Sections are separated by hairline rules with 1rem of air.
- **Experiment:** below an ink rule, a 290px settings column beside the chart (stacked on phones).
- **Rhythm:** field gaps 0.25rem, field spacing 0.75rem, section dividers with 1rem margin and 1rem padding, column gutters 1.6rem.

## Elevation & Depth

Completely flat. There are no shadows anywhere; depth is conveyed by rules (ink for major divisions, hairline for minor ones) and by the sticky legend bar's opaque sheet background. The only translucent layer is the hall overlay, a sheet wash at 78% opacity carrying an italic message.

### Named Rules
**The Flat Sheet Rule.** Paper has no elevation. Separate with a rule, never with a shadow or a raised card.

## Shapes

Square everywhere a box exists: buttons, inputs, selects, segmented groups, badges, stamps, error boxes, the progress bar and the range thumb (an 8 by 17px ink bar on a 1px track) all have 0 radius. Borders are 1px ink for controls, 1.5px for stamps and error boxes. Circles appear only as data marks: guest nodes in the hall and points in the chart. The select arrow is drawn as a small chevron from two gradients, not an icon.

### Named Rules
**The Square Corner Rule.** Boxes have square corners. Roundness is reserved for data points.

## Components

### Buttons
Instrument switches: thin, square, precise.
- **Shape:** square (0 radius), 1px ink border.
- **Default:** transparent with ink text, 0.3rem by 0.8rem padding.
- **Primary:** ink fill with sheet text, min-width 6rem (Play, Copy link, Run experiment).
- **Hover:** default takes a 5% ink tint; primary lightens to a near-ink graphite. Transitions are 120ms ease-out on background and colour, removed under reduced motion.
- **Focus:** 2px ruling-green outline, 2px offset, on every focusable element.
- **Disabled:** muted text and hairline border; primary disabled becomes a hairline fill.

### Segmented buttons
- **Style:** one 1px ink frame, options split by 1px ink dividers, equal widths.
- **Active:** ink fill, sheet text; disabled active falls to muted fill.
- Used for tables k, difficulty, language and the linear/log scale switch.

### Inputs / Fields
- **Number and select:** 1px ink border, square, field-white interior, 0.28rem by 0.5rem padding; selects carry the drawn chevron.
- **Range:** 1px ink track with a square 8 by 17px ink thumb; muted thumb when disabled.
- **Checkbox and progress:** native, with ink accent colour; progress is a 4px ink bar on a hairline track.
- **Field label:** label text left, current value right in 600 ink.

### Badges
- Caption-size 600 small caps in a 1px currentColor box; green for polynomial, red for exponential.

### Result stamp (signature)
- An inline ruled cell, 1.5px border, 600 small caps at 1.25rem. Green for a valid plan found, red for no solution, ochre for step limit reached, hairline border with muted text while pending.

### Log ruler (signature)
- A strip of semi-log paper from 10⁰ to the bound's decade: green major decade ticks, soft green minor ticks for 2 to 9 (thinned to 2 and 5, then none, as decades narrow), an ink bar for steps taken with its reading above, a 2px red bound mark with a small-caps tag, and muted decade labels with real superscript exponents.

### Semi-log chart
- True log ruling: faint green minor lines, soft green major lines, ink axes, ink-2 tick labels at 12.5px with superscript exponents, 13.5px axis labels. A placeholder before data shows the same 40px faint-green grid inside a soft-green border.

### Stress test (walls, peak, negatives)
- On the semi-log chart the step limit is a dotted ink-2 rule labelled in small caps ("step limit 5 M"); each series' wall is a dotted vertical in the series ink, labelled "wall n = 40" in a band above the plot (one line per walled series, so labels never sit on data), with a 3px sheet halo.
- Under the chart, ruled sections with an ink top rule and a 600-weight heading, like the gradient-flow outcomes: the wall (a warning note in ochre that the limit is not a proof, one prose line per method, a numeric table ordered by reach with the series swatch, and an italic-free note on the 10× extrapolation), the hardness peak (prose lines, then the earlier sweep under a small heading), and the re-checked negatives (summary sentence, ruled table; a disagreement count above 0 is set in 600 signal red and also raised as a boxed `.error` alert under the progress line).
- Size fields (from, up to, step) share one row of three number inputs.

### Hall
- Guests on a circle in a 640 viewBox; feud lines in pale grey at 0.9, turning red at 2.6 when both guests share a table, dashed for the latest conflict. Nodes filled by table colour with a 2px sheet stroke and the table number in 600; the active guest gets a 1.5px ink ring. Names in ink-2 outside the ring: horizontal while each guest has room for its name along the circle, set radially like the figures on a dial when the hall is crowded (from about 40 guests), turned half a turn on the left half so they never read upside down; hidden on crowded halls on phones. Caption below in label size with a small-caps lead word.

### Counters
- **Independent groups (divide and conquer).** While a split is active the hall draws the outermost split: each group gets an outline drawn inside the ring through its members, a ring around each member and, inside each unseated member, its group letter (A, B, C…). Groups differ by stroke pattern (dashed, dotted, dash-dot…) in `ink-2`, never by colour alone; the group being solved is drawn solid, 2px, in `ruling`. The current bridge guest gets an ink diamond (1.5px). A caption line lists the groups with their sizes, the one being solved, nested splits and the bridge guest.
- **Division counters and gain line.** For methods that split, three more ruled rows (splits, largest group solved, current recursion depth) and a sentence that sets the sum of the groups' search spaces against the whole one, as typeset maths (kᵃ + kᵇ + kᶜ instead of kᵃ⁺ᵇ⁺ᶜ).
- A definition list as a ruled table: term in ink-2 left, tabular value right, hairline under each row; the steps row in 600 ink.

### Gradient flow
- In the hall, an undecided guest is a pie: one slice per table in that table's fill, clockwise from the top, with a 2px sheet rim; when one table holds at least 98% it is drawn as the usual solid node. The argmax table number stays on the node in ink with a 3px sheet halo (paint-order stroke) so it reads over any slice; the accessible label adds how sure the guest is. A checkbox under the flow counters hides the pies.
- Flow counters reuse the division rows (energy, conflicts of the argmax plan, integration steps, state). The `stuck` stamp is ochre with a dashed border, never the red of "no plan"; it is followed by an ochre note with a link-style button to re-run the wedding with backtracking. Link buttons are ruling-green underlined text, no box.
- Experiment outcomes: a ruled 0–100% chart with three lines told apart by stroke as well as colour (verified plan: solid ruling green; stuck: dashed ochre; step limit: dotted ink-2), a legend, and a ruled numeric table whose "stuck, but a plan existed" column is set in 600 ochre.

### Spectral view
- A `<details>` under the timeline, closed by default, whose summary is a section head with a green ▸ / ▾. Inside, a ruled definition list (small-caps term column 11rem, typeset value), a one-line verdict on the Hoffman bound, a note on the Jacobi cost, a segmented "Colour guests by" switch (tables / spectral cut / heat), the cut or heat readouts, an italic caveat line and a nested "Lovász theta" note.
- Notation: Greek variables are italic like Latin ones (λ, χ, ϑ); `_x` sets a true subscript (λ₂, λ_max), Unicode in plain text. Feuds crossing the cut are dashed ink-2 (1.3px, 4 3).
- Heat: play / pause and back-to-zero buttons beside a time slider (t grows with the square of the slider, so the fast early spreading gets room); a short bulleted list of readouts. Nothing moves until Play; with `prefers-reduced-motion` Play jumps to the end.

## Do's and Don'ts

### Do:
- **Do** write every formula through the notation renderer: `$…$` in translations, italic variables, real superscripts.
- **Do** use the plain-text converter wherever markup cannot render.
- **Do** separate regions with 1px rules: ink for major divisions, hairline for minor ones.
- **Do** rank headings with 600 weight, all small caps and 0.07em tracking in ruling green.
- **Do** stamp outcomes in a square 1.5px ruled cell coloured by meaning.
- **Do** draw every log scale with true 2 to 9 minor subdivisions so it reads as semi-log paper.
- **Do** pair every table colour with the table number on the node.

### Don't:
- **Don't** print exponents with a caret (k^n); set them as superscripts.
- **Don't** round the corners of boxes or add shadows; circles are only for data marks.
- **Don't** use green or red as decoration; green measures, red alarms.
- **Don't** introduce a second typeface or sizes outside the scale.
- **Don't** add blackboard, chalk or antique-paper texture; the ruling is the only ornament.
