# Quiet Joy v1: gaps, decisions and open questions

Recorded while implementing Today on branch `design-v1` (per handoff step 1).
Each item says what the doc left open, what was done meanwhile, and what is
needed to close it. Nothing here changes the doc; it is a list to review.

## Needs a decision

1. **One palette per theme vs Light / Dark / System.** The tokens give each
   theme a single appearance (Coastal Night and Starlight dark, the other
   four light). Settings still has Appearance. Done: a theme always shows its
   own palette (System included); only an explicit Light or Dark that
   contradicts the theme falls back to the app's older derived colors,
   mapped onto the same roles. Needed: keep, or define a second palette per
   theme.
2. **Secondary and muted text on `accentSoft` fails AA** in several themes
   (e.g. Autumn Café 4.25 and 3.84, Coastal Night 4.14 and 3.80). The doc
   puts only primary text there, so every shipped pairing passes; a test
   enforces the pairs the doc specifies. Needed: confirm the rule, or lift
   those tokens.
3. **`accent` is decorative but carries meaning in two places.** It fills
   the slider's covered region and the Weekly Journey's completed trail, and
   falls below 3:1 on Mint & Lilac (2.55), Golden Grove (2.66) and Autumn Café
   (3.11). The meaning is also carried by the traveler (strongAccent) and the
   text labels, so nothing depends on this color alone. Needed: a role for
   "progress fill" that passes 3:1, or confirmation that decorative is
   acceptable here.
4. **No celebration or "achievement" role.** The earlier warm accent that
   marked newly earned progress has no equivalent. Particles keep their
   existing palettes, as the doc requires.

## Not specified (nearest primitive used)

5. Slider: fill color while dragging, done-state label color (chosen by
   contrast), and the "Slide to..." wording (now "Start day" / "End day" per
   the copy table, so only the chevrons suggest swiping).
6. Today header: where Settings lives. Added a 44dp icon button on the date
   line, outside the layout flow. The doc's Today has no header.
7. "Add exercises": no place in the Today composition. Now a text action
   after the last row, which pushes the end hint below it (the doc has the
   hint 24dp under the last row).
8. Exercise row: incomplete ring color (secondary), how "Start here" shows
   without a badge (meta text in strongAccent), the expanded-details layout
   and its actions, and what tapping a completed ring does (undoes the latest
   completion; "Do again" is in the details).
9. Weekly strip and Progress bar: both are defined in 03 but no longer used on
   Today (see "Added after the doc" below). They remain in the spec as
   primitives.
10. Motif: the crescent's cutout radius (24 chosen); "closed bloom" is not
    defined; the alternation in the sun's rays read as full / 72%.
11. Navigation chrome: stack headers (Practice, Settings, Exercise) and the
    other tabs' headers keep the old dark chrome. The tab bar is global, so
    all tabs get it.
12. Copy not in the table: afternoon and evening subtitles (same line as
    morning), empty and error states, "Reopen today", "Do again", "Undo
    latest", "Nothing scheduled for today".
13. Empty-state heading uses the milestone style (the doc says "section
    title" without a size).

## Added after the doc (needs writing into the design system)

- **Weekly Journey** replaces the Reflection's week strip and progress bar.
  A winding SVG trail (viewBox 320 x 150, stroke 9), a traveler placed by arc
  length (ring 18, dot 8), a sun destination (32), and progress-tiered quiet
  energy (60%, 80%, 95%, arrival). Suggested additions to the tokens: the
  journey geometry and sizes; to the copy table: "A little further, a little
  freer.", "{n} of {m} planned practices", "+{n} today", "Your weekly
  practice is complete.". The brief asked for six theme-specific
  destinations; one shared sun is used instead because the blossom read as a
  stray flower and one shape keeps the themes at equal weight.
- **End Day is convergence only**: no cascading shower, inward particles of
  varied size and a closing radial shimmer. Morning is unchanged.
- **Practice**: nine scenarios and a "Done this week" stepper under the
  journey. Rehearsal only; nothing is saved.

## Deviations from the doc

- Slider geometry now 66 / 54 / 6 (was 64 / 56 / 4). Springs, thresholds
  and haptics are unchanged.
- The ambient gradient behind Today (`DayGlow`) is removed for the flat
  canvas. Row dimming before the day starts is kept.
- The old Today progress bar is removed; "n of m done" is now the section
  meta.
- Source of truth: `docs/design/quiet-joy/` (README, 01 to 07, tokens.json). The
  app copy of the tokens is checked against it by a test.

## Not yet verified

- Screenshots in every theme, narrow width, large text and each dark theme
  (the simulator can't switch themes without taps).
- Real-device drag, flick, abort, end reveal, haptics and particle
  performance.
