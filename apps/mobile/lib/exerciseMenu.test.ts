import { describe, expect, it, vi } from 'vitest';
import { choiceGroup, exerciseMenuGroups } from './exerciseMenu';

const base = {
  inFocus: false,
  onToggleFocus: vi.fn(),
  onEdit: vi.fn(),
  onCollections: vi.fn(),
};
const labels = (g: ReturnType<typeof exerciseMenuGroups>) =>
  g.map((items) => items.map((i) => i.label));

describe('exercise menu', () => {
  it('groups practice, management and availability in that order', () => {
    const groups = exerciseMenuGroups({
      ...base,
      onLog: vi.fn(),
      onSleep: vi.fn(),
    });
    expect(labels(groups)).toEqual([
      ['Just did it', 'Add to Focus'],
      ['Edit exercise', 'Manage collections'],
      ['Sleep'],
    ]);
  });

  it('reflects current state', () => {
    const groups = exerciseMenuGroups({
      ...base,
      inFocus: true,
      sleeping: true,
      onSleep: vi.fn(),
      onAddToday: vi.fn(),
    });
    expect(labels(groups)[0]).toEqual(['Add to Today', 'Remove from Focus']);
    expect(labels(groups)[2]).toEqual(['Wake']);
  });

  it('offers Spotlight only when a toggle is given, and reflects its state', () => {
    expect(labels(exerciseMenuGroups(base))[1]).toEqual([
      'Edit exercise',
      'Manage collections',
    ]);
    const groups = exerciseMenuGroups({
      ...base,
      onToggleSpotlight: vi.fn(),
      spotlighted: true,
    });
    expect(labels(groups)[1]).toEqual([
      'Edit exercise',
      'Manage collections',
      'Remove from Spotlight',
    ]);
  });

  it('puts screen-specific actions in their own group and drops empty ones', () => {
    const groups = exerciseMenuGroups({
      ...base,
      extra: [{ label: 'Remove from Today', onPress: vi.fn() }],
    });
    expect(labels(groups)).toEqual([
      ['Add to Focus'],
      ['Edit exercise', 'Manage collections'],
      ['Remove from Today'],
    ]);
  });
});

describe('choice group', () => {
  it('checks the current value and reports the picked one', () => {
    const onPick = vi.fn();
    const items = choiceGroup(
      [
        { value: 'a', label: 'A' },
        { value: 'b', label: 'B' },
      ],
      'b',
      onPick,
    );
    expect(items.map((i) => i.checked)).toEqual([false, true]);
    items[0].onPress();
    expect(onPick).toHaveBeenCalledWith('a');
  });
});
