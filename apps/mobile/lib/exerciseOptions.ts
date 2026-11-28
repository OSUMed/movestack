/** Difficulty choices, matching the web form's select. */
export const DIFFICULTIES = [
  { value: '', label: 'Not set' },
  { value: 'beginner', label: 'Beginner' },
  { value: 'intermediate', label: 'Intermediate' },
  { value: 'advanced', label: 'Advanced' },
] as const;

/** "dumbbell, bench" -> ['dumbbell', 'bench'], as the web form does. */
export const csv = (value: string) =>
  value
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

/** A full http(s) link, or nothing. */
export const isVideoUrl = (value: string) =>
  !value.trim() || /^https?:\/\/\S+\.\S+/i.test(value.trim());
