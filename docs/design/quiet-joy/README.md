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
