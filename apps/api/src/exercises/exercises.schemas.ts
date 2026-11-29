import { z } from 'zod';
import { resourceIdSchema } from '../common/resource-id.schema.js';
import { FREQUENCIES } from '../practice/scheduling.util.js';

export const visibilitySchema = z.enum(['private', 'unlisted', 'public']);
export const frequencySchema = z.enum(FREQUENCIES);

/** Must stay a JSON object: matches the exercises_metadata_is_object_check DB constraint. */
const metadataSchema = z.record(z.string(), z.unknown());

export const createExerciseSchema = z.object({
  priority: z.number().int().min(0).max(5).optional(),
  targetPerWeek: z.number().int().min(0).max(7).optional(),
  /** How often to practice it. Unset = derive from targetPerWeek - see scheduling.util.ts. */
  frequency: frequencySchema.nullable().optional(),
  name: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
  visibility: visibilitySchema.default('private'),
  metadata: metadataSchema.default({}),
});
export type CreateExerciseDto = z.infer<typeof createExerciseSchema>;

export const updateExerciseSchema = createExerciseSchema.partial();
export type UpdateExerciseDto = z.infer<typeof updateExerciseSchema>;

/** Active = not sleeping (the default: the library, Today suggestions, and
 * new Focus Basket picks). Sleeping = archived only. All = both, for Edit
 * Exercises' own status filter and Analytics' historical-inspection toggle. */
export const exerciseStatusSchema = z
  .enum(['active', 'sleeping', 'all'])
  .default('active');

export const listExercisesQuerySchema = z.object({
  /** Case-insensitive substring match on name. */
  search: z.string().trim().min(1).max(200).optional(),
  visibility: visibilitySchema.optional(),
  status: exerciseStatusSchema,
});
export type ListExercisesQuery = z.infer<typeof listExercisesQuerySchema>;

export const addExerciseMediaSchema = z.object({
  provider: z.string().trim().min(1).max(50),
  url: z.url().max(2000),
  title: z.string().trim().max(200).nullable().optional(),
});
export type AddExerciseMediaDto = z.infer<typeof addExerciseMediaSchema>;

/** A collection definition the client hasn't persisted yet - `tempId` is a
 * client-generated placeholder referenced from `updates[].collectionIds`
 * until this request resolves it to a real collection row. */
export const bulkNewCollectionSchema = z.object({
  tempId: z.string().trim().min(1).max(100),
  name: z.string().trim().min(1).max(200),
});
export type BulkNewCollectionDto = z.infer<typeof bulkNewCollectionSchema>;

export const bulkUpdateExerciseSchema = z.object({
  id: resourceIdSchema,
  priority: z.number().int().min(0).max(5).optional(),
  frequency: frequencySchema.nullable().optional(),
  /** The exercise's complete desired collection membership - a mix of real
   * collection UUIDs and/or `tempId`s from `newCollections`. Omitted means
   * "don't touch memberships"; `[]` means "remove from every collection". */
  collectionIds: z.array(z.string().trim().min(1).max(100)).max(100).optional(),
  /** true = sleep (archive), false = wake. Omitted = don't touch. */
  archived: z.boolean().optional(),
});
export type BulkUpdateExerciseDto = z.infer<typeof bulkUpdateExerciseSchema>;

export const bulkUpdateExercisesSchema = z.object({
  newCollections: z.array(bulkNewCollectionSchema).max(50).default([]),
  updates: z.array(bulkUpdateExerciseSchema).min(1).max(500),
});
export type BulkUpdateExercisesDto = z.infer<typeof bulkUpdateExercisesSchema>;
