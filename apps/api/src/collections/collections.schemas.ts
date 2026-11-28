import { z } from 'zod';
import { resourceIdSchema } from '../common/resource-id.schema.js';
import { visibilitySchema } from '../exercises/exercises.schemas.js';

export const createCollectionSchema = z.object({
  name: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).nullable().optional(),
  visibility: visibilitySchema.default('private'),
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
