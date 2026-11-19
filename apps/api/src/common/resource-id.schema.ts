import { z } from 'zod';

// PostgreSQL accepts canonical UUIDs without RFC version/variant bits.
// Existing seed IDs use that format and must remain addressable.
export const resourceIdSchema = z.guid();
