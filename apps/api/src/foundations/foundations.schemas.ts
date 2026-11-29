import { z } from 'zod';
import { resourceIdSchema } from '../common/resource-id.schema.js';
import { contextSchema } from '../practice/practice.schemas.js';

export const installFoundationsSchema = z.object({
  /** Report what would happen without writing anything. */
  dryRun: z.boolean().default(false),
  /**
   * Decisions for flagged near-matches, keyed by pack exercise key: an
   * existing exercise id to reuse, or 'create' for a new one. Unresolved
   * flags create a new exercise - never a silent merge.
   */
  resolutions: z
    .record(z.string(), z.union([resourceIdSchema, z.literal('create')]))
    .default({}),
});
export type InstallFoundationsDto = z.infer<typeof installFoundationsSchema>;

export const foundationsOverviewQuerySchema = z.object({
  timezone: contextSchema.shape.timezone.optional(),
});
