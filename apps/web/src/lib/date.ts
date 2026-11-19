/** Adds `n` calendar days to a `YYYY-MM-DD` string, DST-safe - builds the
 * result via local `Date` field increments (`setDate`), not raw
 * millisecond arithmetic, mirroring the same approach implicit in
 * `localDate()` (hooks/usePractice.ts) and `addDays()`
 * (apps/api/src/practice/scheduling.util.ts). */
export function addLocalDays(date: string, n: number): string {
  const [year, month, day] = date.split('-').map(Number);
  const d = new Date(year, month - 1, day);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
