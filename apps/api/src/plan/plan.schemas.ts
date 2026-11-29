import { z } from 'zod';
import { resourceIdSchema } from '../common/resource-id.schema.js';
import { contextSchema, dateSchema } from '../practice/practice.schemas.js';

export { dateSchema };

export const planTargetTypeSchema = z.enum([
  'exercise',
  'collection',
  'workout',
]);
export type PlanTargetType = z.infer<typeof planTargetTypeSchema>;

export const createPlanItemSchema = z.object({
  date: dateSchema,
  targetType: planTargetTypeSchema,
  targetId: resourceIdSchema,
});
export type CreatePlanItemDto = z.infer<typeof createPlanItemSchema>;

export const movePlanItemSchema = z.object({
  date: dateSchema,
});
export type MovePlanItemDto = z.infer<typeof movePlanItemSchema>;

/** Same shape as practice.schemas.ts's reorderSchema - validates the posted
 * id set against what's actually scheduled that day before applying it. */
export const reorderPlanDaySchema = z.object({
  date: dateSchema,
  itemIds: z
    .array(resourceIdSchema)
    .max(500)
    .refine((ids) => new Set(ids).size === ids.length, 'Duplicate IDs'),
});
export type ReorderPlanDayDto = z.infer<typeof reorderPlanDaySchema>;

export const listPlanQuerySchema = z.object({
  start: dateSchema,
  end: dateSchema,
});
export type ListPlanQuery = z.infer<typeof listPlanQuerySchema>;

export const clearPlanSchema = z.discriminatedUnion('scope', [
  z.strictObject({ scope: z.literal('day'), date: dateSchema }),
  z.strictObject({
    scope: z.literal('future'),
    timezone: contextSchema.shape.timezone,
  }),
]);
export type ClearPlanDto = z.infer<typeof clearPlanSchema>;

export const copyPlanDaySchema = z
  .strictObject({ from: dateSchema, to: dateSchema })
  .refine(({ from, to }) => from !== to, 'Choose a different date');
export type CopyPlanDayDto = z.infer<typeof copyPlanDaySchema>;
