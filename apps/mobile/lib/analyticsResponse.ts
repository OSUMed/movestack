import type { AnalyticsResponse } from '../../web/src/lib/analyticsTable';

/** Reject an invalid response at the query boundary so Analytics can show
 * its retry state instead of crashing while mapping a missing array. */
export function parseAnalyticsResponse(value: unknown): AnalyticsResponse {
  if (
    !value ||
    typeof value !== 'object' ||
    !('days' in value) ||
    ![7, 14, 28].includes(Number(value.days)) ||
    !('exercises' in value) ||
    !Array.isArray(value.exercises) ||
    !('collections' in value) ||
    !Array.isArray(value.collections)
  )
    throw new Error('Invalid analytics response');
  return value as AnalyticsResponse;
}
