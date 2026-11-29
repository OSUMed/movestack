import { afterEach, describe, expect, it, vi } from 'vitest';
import { useCelebrationStore } from './celebrationStore';

vi.mock('react-native', () => ({
  Dimensions: { get: () => ({ width: 402, height: 874 }) },
}));

vi.mock('@/stores/themeStore', () => ({
  useThemeStore: {
    getState: () => ({ celebrationStyle: 'theme', themeId: 'warm-forest' }),
  },
}));

const origin = { x: 345, y: 690 };
const store = useCelebrationStore.getState;

afterEach(() => useCelebrationStore.setState({ event: null, settledId: null }));

describe('celebration completion', () => {
  it('runs the closing callback only after its own event has cleared', () => {
    const finished = vi.fn(() => expect(store().event).toBeNull());
    store().celebrate({ tone: 'evening', origin, onDone: finished });
    const eventId = store().event!.id;

    store().settle();
    store().clear(eventId - 1);
    expect(finished).not.toHaveBeenCalled();

    store().clear(eventId);
    store().clear(eventId);
    expect(finished).toHaveBeenCalledTimes(1);
  });

  it('releases a replaced event without letting it clear the next one', () => {
    const finished = vi.fn();
    store().celebrate({ tone: 'evening', origin, onDone: finished });
    const previousId = store().event!.id;
    store().celebrate({ tone: 'morning', origin });
    const nextId = store().event!.id;

    store().clear(previousId);
    expect(finished).toHaveBeenCalledTimes(1);
    expect(store().event?.id).toBe(nextId);
  });
});
