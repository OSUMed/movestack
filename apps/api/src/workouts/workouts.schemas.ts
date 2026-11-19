import { z } from 'zod';
import { resourceIdSchema } from '../common/resource-id.schema.js';

export const createWorkoutSchema = z.object({
  name: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).nullable().optional(),
});
export type CreateWorkoutDto = z.infer<typeof createWorkoutSchema>;

export const updateWorkoutSchema = createWorkoutSchema.partial();
export type UpdateWorkoutDto = z.infer<typeof updateWorkoutSchema>;

/** Matches the DB check constraints: position/restSeconds >= 0, the rest > 0 if present. */
const prescription = {
  position: z.number().int().min(0).default(0),
  sets: z.number().int().positive().nullable().optional(),
  reps: z.number().int().positive().nullable().optional(),
  durationSeconds: z.number().int().positive().nullable().optional(),
  restSeconds: z.number().int().min(0).nullable().optional(),
};

export const addWorkoutExerciseSchema = z.object({
  exerciseId: resourceIdSchema,
  ...prescription,
});
export type AddWorkoutExerciseDto = z.infer<typeof addWorkoutExerciseSchema>;

export const updateWorkoutExerciseSchema = z.object(prescription).partial();
export type UpdateWorkoutExerciseDto = z.infer<
  typeof updateWorkoutExerciseSchema
>;
