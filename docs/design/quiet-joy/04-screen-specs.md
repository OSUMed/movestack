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
