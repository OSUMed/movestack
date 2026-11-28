# Quiet Joy / MoveStack — design system v1.0

**Status:** proposed implementation baseline. **Scope:** native Expo / React Native, iPhone first.

Calm at rest. Playful in motion. Joyful on completion.

## Authority

1. Existing business logic, accessibility and verified gesture behavior must survive.
2. `tokens.json` is authoritative for visual values; component and screen specs define their application.
3. Do not invent visual variants, copy, colors, radii or motion effects. If existing functionality is not covered, retain it using the nearest defined primitive and document the gap.
4. Accessibility, safe areas, text scaling and real content override fixed sample geometry; report deviations rather than clipping content.
5. The design is proposed, not measured from the repository. Implement on `design/quiet-joy`; do not change main or deploy without approval.

Read files 01–07 in order. Implement Today in all states first. Preserve all current themes, features, celebration choreography and practice mode. No new dependencies except required font assets if unavailable. No redesign of unrelated screens until Today is approved.

---

# 01 / Foundations

All dimensions are dp unless type size (sp) or timing (ms). Use native safe areas, not hardcoded status-bar heights. Base reference: 390dp viewport, 334dp content width. Center content at max 480dp; under 360dp use 20dp horizontal padding, otherwise 28dp. No fixed screen height. Vertical scrolling is native.

## Type

Lora Regular (400) for greeting, page, section and milestone only. Inter for all functional text. Exact scale in tokens.json; no synthetic bold. Use native text scaling; never cap accessibility sizes merely for fidelity. At large sizes wrap labels and move decoration below or hide it. Do not ship a serif fallback as final; confirm fonts load on iOS.

## Rhythm

4dp base. Use tokens only. Date → greeting 12; greeting → subtitle 8; header → slider 32; slider → section 36; section → rows 16. Major sections 32. Rows min 64, vertical padding 12, two-line gap 4. No extra margin around separators.

## Surfaces

Canvas background is flat. No gradient, glass, texture, or shadow by default. Ordinary rows transparent with a 1dp divider. Surface only for navigation and grouped controls; elevated only for sheets/popovers. Radius 8 utility, 12 field/button, 16 meaningful panel, 24 sheet, 33 slider, 999 true pill. Do not wrap headings in cards. Border default none. Focus 2dp focus token. Icons 1.75dp rounded stroke, consistent family. Shadows none in core screens; native modal shadow may remain.

## Accessibility

Minimum 44×44dp touch target; 4.5:1 normal text and 3:1 large text/essential graphics where applicable. Decorative motifs excluded from accessibility tree. Use labels, state announcements and non-drag controls. Respect reduced motion. Verify all foreground/background pairs; if a color fails, change the semantic token centrally and document the change.

---

# 02 / Themes

Use the complete semantic palettes in tokens.json. Do not derive arbitrary opacity variants for readable text. Strong accent is for primary controls and completed marks; onAccent is their foreground. Accent is decorative unless contrast is verified. AccentSoft is slider track and selected background; primary text on soft surfaces. Surface for tab bar; elevated for sheets; divider for hairlines; motif for nonessential ornament. Danger only for destructive actions or real errors, never incomplete practice.

| Theme         | Cascading objects        | Gesture energy          |
| ------------- | ------------------------ | ----------------------- |
| Warm Forest   | Existing petals/blossoms | Soft golden-green motes |
| Autumn Café   | Existing leaves          | Amber sparks            |
| Golden Grove  | Existing leaves          | Golden motes            |
| Mint & Lilac  | Existing snowflakes      | Crystal glints          |
| Coastal Night | Existing bubbles         | Aqua motes              |
| Starlight     | Existing stars           | Delicate stardust       |

Preserve actual particle shapes, palettes and style override behavior already implemented. The table is direction for any missing mapping only. Theme changes never alter component geometry, typography or navigation. Do not add themes. If more existing themes are found, preserve them and document their token mapping before rollout.

---

# 03 / Component specifications

All components use tokens.json. Default surfaces are flat, shadowless, and borderless unless specified.

| Component                 | Anatomy and fixed dimensions                                                                                                             | State treatment                                                                                                                                                               |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Greeting                  | Date eyebrow; 12 gap; greeting; 8 gap; supporting body. Motif 76×76 aligned trailing to lower greeting region, outside text bounds.      | Morning sun; evening crescent/closed bloom. Hide motif if overlap at small widths or large text.                                                                              |
| Slider                    | Full content width; 66 high; radius 33; inset 6; thumb 54; icon 22; centered label. Track accentSoft; thumb strongAccent; icon onAccent. | Idle arrow; pressed/dragged existing deformation; filled region tracks thumb; committed check; disabled retains legibility with muted colors; loading prevents repeat commit. |
| Section header            | Lora section, trailing meta aligned baseline; 16 below before rows.                                                                      | Trailing count wraps below on narrow screens. No badge.                                                                                                                       |
| Exercise row              | Min 64 high; vertical 12; title and meta gap 4; trailing 44 hit area with 26 circle; 12 gap between text and control. 1 divider.         | Incomplete transparent ring; complete strongAccent fill/onAccent check 14; expanded existing details inline; no fake completion.                                              |
| Exercise expanded details | 12 gap below row title, 16 bottom padding; body/meta hierarchy; controls use standard buttons.                                           | Preserve existing dose, frequency, instructions, editing and completion semantics.                                                                                            |
| Primary button            | Min 48 high, radius 12, horizontal 16; strongAccent/onAccent; button type.                                                               | Press 0.96 scale if motion allowed; disabled surface/muted; loading spinner and stable label width.                                                                           |
| Secondary button          | Same geometry; accentSoft/primary text.                                                                                                  | Press feedback; no additional shadow.                                                                                                                                         |
| Text action               | Min 44 hit target, label type, strongAccent.                                                                                             | Underline on focus where appropriate; no pill.                                                                                                                                |
| Icon button               | 44 hit target; icon 22; no persistent background.                                                                                        | Press surface; accessibility label required.                                                                                                                                  |
| Text field                | Min 48 high; radius 12; horizontal 12; surface; body text; 1 divider border.                                                             | Focus 2 focus token; error danger with textual explanation; disabled muted.                                                                                                   |
| Segmented control         | Min 44 high; radius 12; surface; selected strongAccent/onAccent; label.                                                                  | Equal flexible segments; allow wrap or native alternative when text scales.                                                                                                   |
| Switch                    | Native control, theme tint; row min 52.                                                                                                  | Native on/off/disabled semantics.                                                                                                                                             |
| Progress bar              | Height 8, radius 4, accentSoft track, strongAccent fill.                                                                                 | Animate genuine new progress only; accessible numerator/denominator.                                                                                                          |
| Weekly strip              | Seven equal flex columns; marker 28×28 radius 8; gap 8; weekday meta below gap 4.                                                        | Practiced strongAccent/onAccent; no activity accentSoft; future outline divider; today 2 focus outline.                                                                       |
| Reflection                | No outer card; milestone type heading, body insight, weekly strip; gaps 12/16/24 as screen spec.                                         | Actual data only; neutral no-practice state.                                                                                                                                  |
| Bottom tabs               | 60 high above native safe inset; surface, top divider; icon 24; label tab; gap 4.                                                        | Active strongAccent + weight 600; inactive secondary; actual destinations unchanged.                                                                                          |
| Sheet/modal               | Elevated surface, radius 24 top corners, 24 padding; native behavior.                                                                    | Only existing necessary modal flows, never ritual celebration.                                                                                                                |
| End-day reveal hint       | Centered text action, min 44 hit, trailing/downstream placement at list end.                                                             | Tap and existing overscroll reveal; no persistent competing slider.                                                                                                           |
| Empty/loading/error       | Plain canvas; section title, body, optional standard action; 12 gaps.                                                                    | Keep useful content visible; no decorative placeholder cards.                                                                                                                 |

## Motif geometry

Reference viewBox 0 0 84 84, center (42,42). Center circle radius 13. Twelve rays rotated by 30°; ray local path `M0 -15 Q8 -32 0 -42 Q-8 -32 0 -15 Z`. Alternate motif color and motif at 72% opacity; center motif at 80%. Render 76dp. No border or shadow. Evening crescent: outer radius 28 with offset cutout (10,-8), or equivalent closed botanical shape only if already existing. Motif never intercepts touches.

---

# 04 / Screen composition

Reference viewport 390dp wide. Coordinates below relative to safe-area top, not physical screen. Use flow layout; no absolute positioning except decorative motif within reserved space. Preserve actual content and destinations.

## Today / before start

- x=28, y=20: date (16 line height).
- y=48: greeting (46 line height).
- y=102: subtitle (22 line height).
- y=156: slider (66 high, width 334).
- y=258: section header (34 high).
- y=308: first exercise row (min 64).
- Motif in right-side greeting region; reserve width where possible, never cover greeting/subtitle. If text needs full width, place motif after supporting line or hide at accessibility sizes.
- Bottom tabs pinned with safe inset; scroll content padding bottom 24 above navigation.

## Today / active

Keep date and existing active greeting/next-action content. Start slider folds away using existing choreography. Practice section follows header by 32. Keep exercise ordering, metadata and expand/edit/complete behavior. End-day hint appears after final row with 24 top gap and 44 hit area. Revealed End Day slider follows with 12 gap. Preserve native overscroll and tap fallback.

## Today / ended

Date, Rest well. heading, concise supporting line. After 32 gap show weekly progress section (section type); after 16 gap seven-day strip; after 24 gap a milestone (milestone type) and 8 gap supporting body. No second dashboard or full-screen overlay. Keep completed practice history accessible below with 32 gap if already available. Use existing week definition and real data; show no invented metrics.

## Other screens (phase two only)

Exercises: date not required; page heading 32, 24 gap to existing filter/search actions, 16 gap to flat list. Existing editing and grouping preserved. Progress: page heading, 24 gap, existing metrics grouped by 32 section rhythm; charts use semantic accent and textual labels; no unnecessary cards. Settings: page heading, 24 gap, flat rows grouped by 24 gap and section labels; retain every option. Practice: same slider component, existing tabs, no production state writes; use shared reflection component with fixtures. Actual routes may differ; map to existing routes, never invent navigation destinations.

---

# 05 / Motion and celebration contract

Existing working physics are authoritative. Do not replace Reanimated 4 worklets with React state per frame. The values below are existing described behavior or explicitly fallback tuning targets, not measured code values.

| State        | Contract                                                                                                         |
| ------------ | ---------------------------------------------------------------------------------------------------------------- |
| Pickup       | 0.96 scale, light haptic, touch target unchanged                                                                 |
| Drag         | Direct finger tracking; velocity deformation up to 1.10 horizontal; reciprocal vertical scale; fill synchronized |
| Anticipation | Final 20% tension; preserve existing implementation                                                              |
| Commit       | Existing 72% release or fast flick from 35%; do not invent velocity threshold; verify actual code                |
| Impact       | Existing 13% squash/rebound; celebration begins on impact                                                        |
| Check        | Preserve existing draw and pop; fallback draw 220ms only if missing                                              |
| Abandon      | Spring to start, no completion or celebration                                                                    |
| Fold         | Preserve existing fold; fallback 240ms; never block interaction                                                  |

Preserve morning crisp vs evening soft haptic, existing 33% tick and completion tick. If actual gesture behavior differs from this description, report rather than overwrite. No new idle motion. Existing particle count, physics, duration and origin rules stay unchanged. Two layers: full-screen theme objects and smaller directional energy particles. Morning outward; evening inward. Keep existing evening exercise ticks/card stamps and ensure actual completion status is not misrepresented. Reduced motion: existing fades, omit decorative particles if appropriate; fallback 100ms. No replay on hydration. Rehearsal isolated from production. Reflection animates newly earned progress once, no invented milestones or double count. Reopening day preserves existing domain semantics. No additional celebration engine.

---

# 06 / Editorial voice

Warm, adult, concise. No motivational paragraphs, shame or exclamation-heavy language. Existing localizations and meaningful content take precedence over sample copy.

| Context           | Copy                                |
| ----------------- | ----------------------------------- |
| Morning           | Good morning.                       |
| Morning subtitle  | A little better, a little freer.    |
| Start action      | Start day                           |
| Active invitation | Let's move.                         |
| Section           | Your practice                       |
| End hint          | Swipe up to end your day            |
| End action        | End day                             |
| Completed heading | Rest well.                          |
| Weekly section    | This week                           |
| Milestone         | {Exercise} reached its weekly goal. |
| No practice       | Tomorrow is a fresh start.          |

Use actual counts, pluralization and dates. No fake goal attainment, no guilt, no missed streak warnings. Prioritize one newly achieved milestone, otherwise one true weekly progress insight, otherwise warm neutral copy. Never imply an exercise was completed if it was not.

---

# 07 / Engineering handoff and acceptance

1. Inspect repo and record actual routes, theme names, fonts, components, gesture parameters and data contracts. Record gaps between this spec and repo. Create branch from current working state without discarding local changes.
2. Implement typed tokens from tokens.json; map semantic roles centrally. Load Lora 400 and Inter 400/500/600 via existing Expo font mechanism. Verify actual font rendering.
3. Implement primitives and Today layout only. Preserve all state, data, gesture and practice logic. No new feature work. No broad refactor.
4. Capture before/after on reference 390dp width for morning, active, revealed end and completed states, in all existing themes. Also test narrow width, large text and dark theme. If screenshots unavailable state that explicitly.
5. Run existing lint/typecheck/tests and relevant state-transition tests. Verify exact token use, no clipping, touch targets, contrast, no repeated celebrations, persistence, practice isolation, no false milestones. Test real iPhone drag, flick, abort, end reveal, haptics and particle performance; distinguish simulator from real-device results.
6. Stop after Today and deliver changed files, screenshots, deviations, test results and unresolved issues. Do not silently roll out to other screens or commit to main. Phase two only on approval.

## Visual QA checklist

- Flat canvas; no unsolicited gradients, shadows, cards or pills.
- 28dp margins on reference, correct type scale, divider and control dimensions.
- Motif never overlaps text, safe areas respected, scroll content accessible.
- Slider remains 66/54/6 geometry, existing physics unchanged.
- Theme colors semantic, contrast verified. Same geometry in every theme.
- No changes to exercise data, functionality, navigation or celebration intensity.

## Prompt to execute

Read README.md and every file in this directory. Treat tokens.json and component/screen contracts as implementation requirements, not inspiration. Implement phase one on design/quiet-joy. Do not invent unspecified styling or alter existing behavior. Apply documented accessibility exceptions, report any unavoidable deviations, and stop after Today for review.

## Appendix: canonical tokens

```json
{
  "version": "1.0.0",
  "units": "React Native dp; type sp; motion ms",
  "space": [0, 4, 8, 12, 16, 20, 24, 28, 32, 36, 40, 48, 56, 64],
  "radius": {
    "none": 0,
    "small": 8,
    "field": 12,
    "panel": 16,
    "sheet": 24,
    "slider": 33,
    "pill": 999
  },
  "stroke": {
    "divider": 1,
    "control": 1.5,
    "focus": 2,
    "icon": 1.75
  },
  "type": {
    "greeting": {
      "family": "Lora",
      "weight": 400,
      "size": 38,
      "lineHeight": 46,
      "letterSpacing": -0.8
    },
    "page": {
      "family": "Lora",
      "weight": 400,
      "size": 32,
      "lineHeight": 40,
      "letterSpacing": -0.5
    },
    "section": {
      "family": "Lora",
      "weight": 400,
      "size": 26,
      "lineHeight": 34,
      "letterSpacing": -0.3
    },
    "milestone": {
      "family": "Lora",
      "weight": 400,
      "size": 22,
      "lineHeight": 30,
      "letterSpacing": 0
    },
    "title": {
      "family": "Inter",
      "weight": 600,
      "size": 16,
      "lineHeight": 22,
      "letterSpacing": 0
    },
    "body": {
      "family": "Inter",
      "weight": 400,
      "size": 15,
      "lineHeight": 22,
      "letterSpacing": 0
    },
    "label": {
      "family": "Inter",
      "weight": 500,
      "size": 15,
      "lineHeight": 20,
      "letterSpacing": 0
    },
    "meta": {
      "family": "Inter",
      "weight": 400,
      "size": 12,
      "lineHeight": 18,
      "letterSpacing": 0
    },
    "eyebrow": {
      "family": "Inter",
      "weight": 500,
      "size": 11,
      "lineHeight": 16,
      "letterSpacing": 1.7
    },
    "tab": {
      "family": "Inter",
      "weight": 500,
      "size": 11,
      "lineHeight": 16,
      "letterSpacing": 0
    },
    "button": {
      "family": "Inter",
      "weight": 600,
      "size": 15,
      "lineHeight": 20,
      "letterSpacing": 0
    }
  },
  "layout": {
    "padding": 28,
    "compactPadding": 20,
    "compactWidthBelow": 360,
    "maxContentWidth": 480,
    "headerTop": 20,
    "dateToGreeting": 12,
    "greetingToSubtitle": 8,
    "headerToSlider": 32,
    "sliderToSection": 36,
    "sectionToRows": 16,
    "sectionGap": 32,
    "rowMinHeight": 64,
    "rowVerticalPadding": 12,
    "rowGap": 4,
    "hitTarget": 44,
    "tabHeight": 60
  },
  "component": {
    "slider": {
      "height": 66,
      "radius": 33,
      "thumb": 54,
      "inset": 6,
      "icon": 22
    },
    "exercise": {
      "checkDiameter": 26,
      "checkHitTarget": 44,
      "checkStroke": 1.5,
      "checkIcon": 14
    },
    "button": {
      "height": 48,
      "radius": 12,
      "paddingX": 16
    },
    "field": {
      "height": 48,
      "radius": 12,
      "paddingX": 12
    },
    "motif": {
      "size": 76,
      "rays": 12
    },
    "weekly": {
      "marker": 28,
      "markerRadius": 8,
      "gap": 8
    },
    "tab": {
      "icon": 24,
      "height": 60
    }
  },
  "themes": {
    "Warm Forest": {
      "background": "#F3F2E7",
      "text": "#294737",
      "secondary": "#52685B",
      "muted": "#596D60",
      "accent": "#64866B",
      "strongAccent": "#345B47",
      "accentSoft": "#DCE5D5",
      "surface": "#E8EADE",
      "elevated": "#FAF9F1",
      "divider": "#CDD5CA",
      "motif": "#CBB375",
      "onAccent": "#FFFFFF",
      "success": "#345B47",
      "danger": "#A13E38",
      "focus": "#345B47"
    },
    "Autumn Café": {
      "background": "#F3E9DB",
      "text": "#624330",
      "secondary": "#735943",
      "muted": "#78604D",
      "accent": "#AC7957",
      "strongAccent": "#80583D",
      "accentSoft": "#E6CDB4",
      "surface": "#EEE0CF",
      "elevated": "#FAF3E9",
      "divider": "#DAC8B4",
      "motif": "#C48D49",
      "onAccent": "#FFFFFF",
      "success": "#80583D",
      "danger": "#A13E38",
      "focus": "#80583D"
    },
    "Coastal Night": {
      "background": "#233B46",
      "text": "#DCEBE8",
      "secondary": "#A8C1C4",
      "muted": "#A0B9BD",
      "accent": "#81B9BE",
      "strongAccent": "#A3D0CF",
      "accentSoft": "#345760",
      "surface": "#2C4852",
      "elevated": "#304E58",
      "divider": "#42606A",
      "motif": "#98C7CC",
      "onAccent": "#233B46",
      "success": "#A3D0CF",
      "danger": "#FFAAA0",
      "focus": "#A3D0CF"
    },
    "Starlight": {
      "background": "#302D49",
      "text": "#EDE7F5",
      "secondary": "#BBB1CC",
      "muted": "#B8AEC9",
      "accent": "#B6A4DC",
      "strongAccent": "#D0BFEF",
      "accentSoft": "#484364",
      "surface": "#3B3657",
      "elevated": "#413B60",
      "divider": "#554E70",
      "motif": "#DBCAEC",
      "onAccent": "#302D49",
      "success": "#D0BFEF",
      "danger": "#FFAAA0",
      "focus": "#D0BFEF"
    },
    "Mint & Lilac": {
      "background": "#F0F1EB",
      "text": "#344942",
      "secondary": "#52665F",
      "muted": "#596B64",
      "accent": "#829E90",
      "strongAccent": "#426859",
      "accentSoft": "#DCE8DF",
      "surface": "#E6E9E2",
      "elevated": "#FAFBF7",
      "divider": "#CED9D0",
      "motif": "#B5A3D3",
      "onAccent": "#FFFFFF",
      "success": "#426859",
      "danger": "#A13E38",
      "focus": "#426859"
    },
    "Golden Grove": {
      "background": "#F5EEDB",
      "text": "#4D472D",
      "secondary": "#6B6042",
      "muted": "#71664B",
      "accent": "#AA904F",
      "strongAccent": "#685526",
      "accentSoft": "#E9DDBA",
      "surface": "#EEE5CB",
      "elevated": "#FCF7E9",
      "divider": "#DCD1B3",
      "motif": "#C5A04C",
      "onAccent": "#FFFFFF",
      "success": "#685526",
      "danger": "#A13E38",
      "focus": "#685526"
    }
  },
  "motion": {
    "policy": "Existing verified gesture physics and celebration settings take precedence; fallback values only",
    "pressScale": 0.96,
    "maxStretch": 1.1,
    "impactScale": 0.87,
    "tensionStart": 0.8,
    "commitProgress": 0.72,
    "flickMinimumProgress": 0.35,
    "springFallback": {
      "stiffness": 380,
      "damping": 22,
      "mass": 0.8
    },
    "fade": 160,
    "checkDraw": 220,
    "fold": 240,
    "reducedFade": 100
  }
}
```
