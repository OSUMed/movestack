import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  STARTER_GUIDE,
  STARTER_LIBRARY_COLLECTIONS,
  STARTER_LIBRARY_EXERCISES,
} from './starter-library.data.js';
import type { OnboardingStatus } from './onboarding.schemas.js';

function toStatus(profile: {
  onboardingCompletedAt: Date | null;
  starterLibrarySeededAt: Date | null;
  onboardingVisible: boolean;
}): OnboardingStatus {
  return {
    onboardingCompleted: profile.onboardingCompletedAt !== null,
    starterLibrarySeeded: profile.starterLibrarySeededAt !== null,
    onboardingVisible: profile.onboardingVisible,
  };
}

/** Builds the exercise notes field from everything the starter spec offers
 * beyond `description` (coaching cue, starter dose, easier/harder variants),
 * so none of the researched guidance is dropped even though Exercise has no
 * dedicated fields for it. */
function buildNotes(exercise: (typeof STARTER_LIBRARY_EXERCISES)[number]) {
  return [
    `Coaching cue: ${exercise.coachingNotes}`,
    `Starter dose (educational guidance, not a required target): ${exercise.starterDose}`,
    `Easier variation: ${exercise.easierVariation}`,
    `Progression: ${exercise.progression}`,
  ].join('\n');
}

@Injectable()
export class OnboardingService {
  constructor(private readonly prisma: PrismaService) {}

  /** Static, read-only copy of the starter guide spec - never fabricated,
   * always the provider/title/url pairs from the seed data itself. */
  getStarterGuide() {
    return STARTER_GUIDE;
  }

  async getStatus(ownerId: string): Promise<OnboardingStatus> {
    const profile = await this.prisma.profile.findUniqueOrThrow({
      where: { id: ownerId },
      select: {
        onboardingCompletedAt: true,
        starterLibrarySeededAt: true,
        onboardingVisible: true,
      },
    });
    return toStatus(profile);
  }

  /** Settings-page toggle: turning it back on makes onboarding reappear on
   * the next sign-in even though it was already completed. */
  async setVisible(
    ownerId: string,
    visible: boolean,
  ): Promise<OnboardingStatus> {
    await this.prisma.profile.update({
      where: { id: ownerId },
      data: { onboardingVisible: visible },
    });
    return this.getStatus(ownerId);
  }

  /** "Start from scratch": marks onboarding done without creating anything.
   * Idempotent - a repeat call just confirms the already-completed state. */
  async skip(ownerId: string): Promise<OnboardingStatus> {
    await this.prisma.profile.updateMany({
      where: { id: ownerId, onboardingCompletedAt: null },
      data: { onboardingCompletedAt: new Date() },
    });
    return this.getStatus(ownerId);
  }

  /**
   * Imports the 20-exercise starter library into the caller's own account.
   *
   * Idempotent and transaction-safe: the guard update
   * (`starterLibrarySeededAt: null` in the WHERE clause) runs *inside* the
   * same transaction as the creates. Two concurrent requests serialize on
   * that row's lock - the loser's guard update affects zero rows and it
   * skips straight to returning the already-seeded status, so the library
   * is never imported twice. Any failure partway through rolls the whole
   * transaction back, including the guard, so a DB error never leaves a
   * half-seeded library (the user can simply retry).
   */
  async importStarterLibrary(ownerId: string): Promise<OnboardingStatus> {
    const already = await this.getStatus(ownerId);
    if (already.starterLibrarySeeded) return already;

    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.profile.updateMany({
        where: { id: ownerId, starterLibrarySeededAt: null },
        data: {
          starterLibrarySeededAt: new Date(),
          onboardingCompletedAt: new Date(),
        },
      });
      if (count === 0) return; // another request won the race

      const collectionsByName = new Map<string, string>();
      for (const c of STARTER_LIBRARY_COLLECTIONS) {
        const created = await tx.collection.create({
          data: { ownerId, name: c.name, description: c.description },
        });
        collectionsByName.set(c.name, created.id);
      }

      const positionByCollection = new Map<string, number>();
      for (const exercise of STARTER_LIBRARY_EXERCISES) {
        const created = await tx.exercise.create({
          data: {
            ownerId,
            name: exercise.name,
            description: exercise.description,
            notes: buildNotes(exercise),
            priority: 3,
            targetPerWeek: 0,
            frequency: 'as_needed',
            metadata: {
              category: exercise.category,
              equipment: [exercise.equipment],
              tags: [exercise.category],
              sourceUrl: exercise.sourceUrl,
              sourceProvider: exercise.sourceProvider,
              sourceTitle: exercise.sourceTitle,
              sourceScope: exercise.sourceScope,
              sourceCaveat: exercise.sourceCaveat,
            },
          },
        });

        for (const collectionName of exercise.collections) {
          const collectionId = collectionsByName.get(collectionName);
          if (!collectionId) continue;
          const position = positionByCollection.get(collectionName) ?? 0;
          positionByCollection.set(collectionName, position + 1);
          await tx.collectionExercise.create({
            data: { collectionId, exerciseId: created.id, position },
          });
        }
      }
    });

    return this.getStatus(ownerId);
  }
}
