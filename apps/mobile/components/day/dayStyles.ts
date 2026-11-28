import { StyleSheet } from 'react-native';
import {
  layout,
  space,
  stroke,
  type,
  type QuietPalette,
} from '@/theme/quietJoy';

/** The look of the day screen. Today and Practice both use it, so Practice
 * is guaranteed to look like Today. Flat canvas: no gradients, shadows or
 * cards; rows are separated by a 1dp divider and nothing else. */
export const makeDayStyles = (q: QuietPalette) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: q.background },
    center: {
      alignItems: 'center',
      justifyContent: 'center',
      gap: space[3],
      padding: space[8],
    },
    // Header to slider is 32; the slider to the next section is 36 (this
    // block's 4 plus the section's own 32), and both fold away together.
    sliderBlock: { paddingTop: layout.headerToSlider, paddingBottom: space[1] },
    section: { marginTop: layout.sectionGap },
    separator: { height: stroke.divider, backgroundColor: q.divider },
    muted: { ...type('body'), color: q.secondary, textAlign: 'center' },
    error: { ...type('body'), color: q.danger, marginBottom: space[3] },
    empty: { paddingVertical: space[6], gap: space[2] },
    emptyTitle: { ...type('milestone'), color: q.text },
    emptyBody: { ...type('body'), color: q.secondary },
    reopen: { alignSelf: 'stretch', marginTop: space[4], gap: space[6] },
    // Keeps End Day visually apart from exercise management above it.
    endSeparator: {
      height: stroke.divider,
      backgroundColor: q.divider,
      marginTop: space[6],
      marginBottom: space[4],
    },
  });
