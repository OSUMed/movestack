export { cn } from 'cn';

/** Picks the single best-matching nav href for the current pathname, so
 * '/exercises/edit' doesn't also light up '/exercises' just because it's a
 * string prefix - whichever matching href is longest (i.e. most specific)
 * wins. Matches on exact equality or a '/'-bounded prefix, never a partial
 * path segment (e.g. '/exercises' won't match '/exercises-archive'). */
export function activeNavHref(
  pathname: string,
  hrefs: string[],
): string | null {
  const matches = hrefs.filter(
    (href) => pathname === href || pathname.startsWith(`${href}/`),
  );
  if (matches.length === 0) return null;
  return matches.reduce((best, href) =>
    href.length > best.length ? href : best,
  );
}
