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
