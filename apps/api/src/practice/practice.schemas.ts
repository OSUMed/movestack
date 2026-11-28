import { z } from 'zod';
import { resourceIdSchema } from '../common/resource-id.schema.js';
export const dateSchema = z.iso.date();
export const contextSchema = z.object({
  date: dateSchema,
  timezone: z
    .string()
    .max(100)
    .refine((value) => {
      try {
        new Intl.DateTimeFormat('en', { timeZone: value });
        return true;
      } catch {
        return false;
      }
    }, 'Invalid timezone'),
});
export const idsSchema = z
  .array(resourceIdSchema)
  .min(1)
  .max(500)
  .refine((ids) => new Set(ids).size === ids.length, 'Duplicate IDs');
export const completeSchema = z.object({
  exerciseIds: idsSchema,
  requestId: z.uuid(),
});
export const historicalSchema = contextSchema.extend({
  exerciseId: resourceIdSchema,
  requestId: z.uuid(),
});
export const scheduleSchema = z.object({
  exerciseIds: idsSchema,
  date: dateSchema,
});
export const reorderSchema = z.object({
  exerciseIds: z
    .array(resourceIdSchema)
    .max(500)
    .refine((ids) => new Set(ids).size === ids.length),
  date: dateSchema,
});
export const analyticsSchema = contextSchema.extend({
  days: z.coerce
    .number()
    .int()
    .refine((v) => [7, 14, 28].includes(v), {
      message: 'days must be 7, 14, or 28',
    }),
  /** Sleeping exercises are excluded from the table and collection scores by
   * default - they shouldn't count as a decline or appear newly overdue.
   * Set true only for the explicit "include sleeping" historical view. */
  includeArchived: z.coerce.boolean().default(false),
});
