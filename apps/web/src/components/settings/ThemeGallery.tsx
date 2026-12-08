'use client';

import { Check } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { ThemeSidebarScene } from '@/components/layout/ThemeSidebarScene';
import { useThemeStore } from '@/stores/themeStore';
import { QUIET_JOY_PREVIEW } from '@/themes/quietJoy';
import { THEMES, type ThemeDefinition } from '@/themes/registry';
import { cn } from '@/lib/utils';

/** Settings → Appearance: a TickTick-style gallery of theme cards. Each
 * card renders its mini sidebar+canvas preview from that theme's *own*
 * JSON colors directly (not the globally-applied CSS vars), so all 6 show
 * correctly regardless of which theme is actually active - only clicking
 * a card changes the real app (via themeStore.setTheme, which flips the
 * `data-theme` attribute instantly, no reload). */
export function ThemeGallery() {
  const themeId = useThemeStore((s) => s.themeId);
  const setTheme = useThemeStore((s) => s.setTheme);

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {THEMES.map((theme) => (
        <ThemeCard
          key={theme.id}
          theme={theme}
          selected={theme.id === themeId}
          onSelect={() => setTheme(theme.id)}
        />
      ))}
    </div>
  );
}

function ThemeCard({
  theme,
  selected,
  onSelect,
}: {
  theme: ThemeDefinition;
  selected: boolean;
  onSelect: () => void;
}) {
  const reducedMotion = useReducedMotion();
  const { colors } = theme;
  // The look this theme gives the app now (Quiet Joy), falling back to the
  // theme's own colors.
  const qj = QUIET_JOY_PREVIEW[theme.id] ?? {
    canvas: colors.base,
    navigation: colors.base,
    accent: colors.primary,
    strongAccent: colors.structure,
    accentSoft: colors.base,
    motif: colors.achievement,
  };

  return (
    <motion.button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      whileHover={reducedMotion ? undefined : { y: -2 }}
      whileTap={reducedMotion ? undefined : { scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 400, damping: 28 }}
      className={cn(
        'flex flex-col overflow-hidden rounded-xl border text-left transition-shadow focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/40',
        selected
          ? 'border-transparent shadow-[0_0_0_2px_var(--achievement)]'
          : 'border-border hover:shadow-md',
      )}
    >
      {/* Mini sidebar + canvas preview, rendered from this theme's own
       * literal colors (not global CSS vars). */}
      <div
        className="relative flex h-20 w-full"
        style={{ backgroundColor: qj.canvas }}
      >
        <div
          className="relative h-full w-[30%] shrink-0 overflow-hidden"
          style={{ backgroundColor: qj.navigation }}
        >
          <ThemeSidebarScene
            motif={theme.motif}
            artworkSrc={theme.sidebarArtwork}
            size="preview"
          />
        </div>
        <div className="flex flex-1 flex-col justify-end gap-1 p-2">
          <span
            className="h-3 w-10 rounded-full"
            style={{ backgroundColor: qj.strongAccent }}
          />
          <span
            className="h-1.5 w-full rounded-full"
            style={{ backgroundColor: qj.accentSoft }}
          >
            <span
              className="block h-full w-2/3 rounded-full"
              style={{
                background: `linear-gradient(90deg, ${qj.accent}, ${qj.motif})`,
              }}
            />
          </span>
        </div>
        {selected && (
          <span
            className="absolute top-1.5 right-1.5 flex size-5 items-center justify-center rounded-full"
            style={{ backgroundColor: qj.strongAccent, color: '#FFFFFF' }}
          >
            <Check className="size-3" />
          </span>
        )}
      </div>
      <div className="p-2.5">
        <p className="text-sm font-medium">{theme.name}</p>
        <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
          {theme.description}
        </p>
      </div>
    </motion.button>
  );
}
