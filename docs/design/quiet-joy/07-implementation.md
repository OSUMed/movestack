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
