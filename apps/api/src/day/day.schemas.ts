import { z } from 'zod';
import { contextSchema, dateSchema } from '../practice/practice.schemas.js';

const timezone = contextSchema.shape.timezone;

export const dayQuerySchema = z.object({ timezone: timezone.optional() });

export const startDaySchema = z.object({ timezone });

/** End, reopen, and extend name the day they target, so a request from a
 * device that slept past the reset can't land on the wrong day. */
export const dayTransitionSchema = z.object({
  timezone,
  behavioralDate: dateSchema,
});

export const extendDaySchema = dayTransitionSchema.extend({
  until: z.iso.datetime({ offset: true }).transform((v) => new Date(v)),
});

export const daySettingsSchema = z
  .object({
    dayResetHour: z.number().int().min(0).max(23).optional(),
    timezone: timezone.optional(),
  })
  .refine(
    (s) => s.dayResetHour !== undefined || s.timezone !== undefined,
    'Nothing to update',
  );
