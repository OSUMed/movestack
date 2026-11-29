import { z } from 'zod';
import { resourceIdSchema } from '../common/resource-id.schema.js';
import { visibilitySchema } from '../exercises/exercises.schemas.js';

export const createCollectionSchema = z.object({
  name: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).nullable().optional(),
  visibility: visibilitySchema.default('private'),
  /** Weekly Target: distinct practice days a week from its exercises that
   * count toward weekly goals. New collections default to 0 (no goal). */
  weeklyTarget: z.number().int().min(0).max(7).optional(),
  /** Importance for suggestions only; 0 = never suggested. */
  priority: z.number().int().min(0).max(5).optional(),
});
export type CreateCollectionDto = z.infer<typeof createCollectionSchema>;

export const updateCollectionSchema = createCollectionSchema
  .partial()
  .extend({ sleeping: z.boolean().optional() });
export type UpdateCollectionDto = z.infer<typeof updateCollectionSchema>;

export const addCollectionExerciseSchema = z.object({
  exerciseId: resourceIdSchema,
  position: z.number().int().min(0).default(0),
});
export type AddCollectionExerciseDto = z.infer<
  typeof addCollectionExerciseSchema
>;

export const reorderCollectionExerciseSchema = z.object({
  position: z.number().int().min(0),
});
export type ReorderCollectionExerciseDto = z.infer<
  typeof reorderCollectionExerciseSchema
>;
