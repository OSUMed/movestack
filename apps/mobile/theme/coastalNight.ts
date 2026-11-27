/**
 * Mirrors apps/web/src/themes/definitions/coastal-night.json, the
 * hand-authored web palette this native shell reuses. There's no shared
 * theme package yet - keep these two files in sync by eye until porting
 * the other five themes makes that worth building.
 */
export const coastalNight = {
  colors: {
    base: '#f8f5ef',
    structure: '#0e3a40',
    primary: '#8fd7c6',
    achievement: '#f6c97a',
    warm: '#f7a896',
  },
  progressComplete: {
    gradientStart: '#fbe2a7',
    gradientEnd: '#f6c97a',
    glow: '#f6c97a',
    sparkle: '#f7a896',
  },
} as const;
