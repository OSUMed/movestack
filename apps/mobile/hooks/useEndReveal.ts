import { useState } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { haptics } from '@/lib/haptics';

/** How far past the end of the list a drag must pull to count as a swipe up. */
const PULL_PX = 48;

/**
 * The End day slider stays out of sight until asked for: pull the list up
 * past its end (or tap the hint). `onScrollEndDrag` goes on the list.
 */
export function useEndReveal(enabled: boolean) {
  const [revealed, setRevealed] = useState(false);

  function reveal() {
    if (!enabled || revealed) return;
    haptics.softSnap();
    setRevealed(true);
  }

  function onScrollEndDrag(e: NativeSyntheticEvent<NativeScrollEvent>) {
    const { contentOffset, contentSize, layoutMeasurement, contentInset } =
      e.nativeEvent;
    // The resting bottom: the end of the content, or, when everything fits
    // on screen, just the top inset. Pulling beyond it is a swipe up.
    const restingMax = Math.max(
      contentSize.height - layoutMeasurement.height,
      -(contentInset?.top ?? 0),
    );
    if (contentOffset.y - restingMax > PULL_PX) reveal();
  }

  return {
    revealed: revealed && enabled,
    reveal,
    hide: () => setRevealed(false),
    onScrollEndDrag,
  };
}
