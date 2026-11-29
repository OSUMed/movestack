import { listPlanQuerySchema } from '../plan/plan.schemas.js';
import { contextSchema } from '../practice/practice.schemas.js';

export const dateRange = listPlanQuerySchema.shape;
export function validRange({ start, end }: { start: string; end: string }) {
  return start <= end && Date.parse(end) - Date.parse(start) <= 92 * 86_400_000;
}
export const rangeMessage =
  'Use a date range of up to 93 days, with start on or before end';
export const timezone = contextSchema.shape.timezone.optional();
