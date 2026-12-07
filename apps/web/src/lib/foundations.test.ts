import { describe, expect, it } from 'vitest';
import {
  installSummary,
  isFoundation,
  tutorialUrl,
  type FoundationsInstallReport,
} from './foundations';

const report = (
  summary: Partial<FoundationsInstallReport['summary']>,
): FoundationsInstallReport => ({
  dryRun: true,
  version: '1.0',
  exercises: [],
  summary: {
    reuseExercises: 0,
    createExercises: 0,
    flaggedExercises: 0,
    createCollections: 0,
    createWorkouts: 0,
    addMemberships: 0,
    ...summary,
  },
});

describe('installSummary', () => {
  it('describes what an install would add and reuse', () => {
    expect(
      installSummary(
        report({
          createCollections: 14,
          createWorkouts: 1,
          reuseExercises: 3,
          createExercises: 1,
        }),
      ),
    ).toBe(
      'Adds 14 collections and 1 workout. Reuses 3 of your exercises and adds 1 new exercise.',
    );
  });

  it('says so when nothing is left to install', () => {
    expect(installSummary(report({}))).toBe('Everything is already installed.');
  });
});

describe('isFoundation', () => {
  it('recognizes collections from the Foundations pack', () => {
    expect(
      isFoundation({
        metadata: { foundation: { pack: 'foundations' } },
      } as never),
    ).toBe(true);
    expect(isFoundation({ metadata: {} })).toBe(false);
    expect(isFoundation({})).toBe(false);
  });
});

describe('tutorialUrl', () => {
  it('points at the public tutorials bucket', () => {
    expect(tutorialUrl('https://abc.supabase.co/', 'getting-started')).toBe(
      'https://abc.supabase.co/storage/v1/object/public/tutorials/movekeep-getting-started.mp4',
    );
    expect(tutorialUrl('', 'quick-tour')).toBeNull();
  });
});
