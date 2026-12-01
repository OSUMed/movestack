// Cuts automation idle time (reading the screen between steps) out of the
// Getting Started takes, keeping every interaction with a short lead-in and
// enough time after it for the app's response to play out, then runs
// edit-take.mjs. The original takes are kept in out/raw/.
import { execFileSync } from "node:child_process";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { dir as compositor } from "@remotion/compositor-darwin-arm64";
import { ROOT } from "./env.mjs";

/** The video's real length: it can end before the log when the screen is
 * still, because the simulator writes no frames then. */
const videoSeconds = (file) =>
  Number(
    execFileSync(
      join(compositor, "ffprobe"),
      [
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "csv=p=0",
        file,
      ],
      {
        env: { ...process.env, DYLD_LIBRARY_PATH: compositor },
        encoding: "utf8",
      },
    ),
  );

const NAMES = [
  "gs-1-foundation",
  "gs-2-collection-goal",
  "gs-3-daily",
  "gs-4-personal",
  "gs-5-library",
];
const PRE = 0.3;
/** Seconds kept after an interaction, by its label. */
function after(e) {
  if (/^(Start day|End day)$/.test(e.label ?? "")) return 2.6;
  if (/^Just did it$/.test(e.label ?? "")) return 1.5;
  if (/^(Search|Find an exercise|Name$)/.test(e.label ?? "")) return 1.7;
  return 0.9;
}

const manifest = {};
for (const name of NAMES) {
  const log = JSON.parse(
    readFileSync(join(ROOT, "public", "recordings", `${name}.json`), "utf8"),
  );
  // An edited take has no begin mark: skip it. A new take (with one)
  // replaces any original kept from an earlier take.
  if (!log.events.some((e) => e.kind === "begin")) {
    console.log(`${name}: already edited, skipped`);
    continue;
  }
  for (const ext of ["mp4", "json"])
    rmSync(join(ROOT, "out", "raw", `${name}.${ext}`), { force: true });
  const begin = log.events.find((e) => e.kind === "begin").t;
  const end = Math.min(
    log.events.find((e) => e.kind === "end").t,
    videoSeconds(join(ROOT, "public", "recordings", `${name}.mp4`)) - 0.8,
  );
  const spans = [[begin, begin + (name === "gs-3-daily" ? 1.8 : 1.2)]];
  const overrides = {};
  log.events.forEach((e, i) => {
    if (e.kind === "tap" || e.kind === "swipe")
      spans.push([e.t - PRE, e.t + (e.d ?? 0) + after(e)]);
    if (e.kind === "highlight" || e.kind === "zoom")
      spans.push([e.t - 0.1, e.t + (e.d ?? 1.5) + 0.15]);
    if (e.kind === "caption") {
      // Shown just as the next interaction begins.
      const next = log.events
        .slice(i + 1)
        .find((n) => n.kind === "tap" || n.kind === "swipe");
      overrides[i] = { t: (next ? next.t : e.t) - PRE + 0.05 };
    }
  });
  spans.sort((a, b) => a[0] - b[0]);
  const cuts = [];
  for (const [a, b] of spans) {
    const s = Math.max(begin, a);
    const t = Math.min(end, b);
    const last = cuts.at(-1);
    if (t - s < 0.2) continue;
    if (last && s <= last[1] + 0.25) last[1] = Math.max(last[1], t);
    else cuts.push([s, t]);
  }
  manifest[name] = {
    cuts: cuts.map(([a, b]) => [+a.toFixed(2), +b.toFixed(2)]),
    events: overrides,
  };
  const kept = cuts.reduce((n, [a, b]) => n + b - a, 0);
  console.log(`${name}: ${(end - begin).toFixed(1)} s -> ${kept.toFixed(1)} s`);
}
const file = join(ROOT, "out", "gs-edit.json");
writeFileSync(file, JSON.stringify(manifest, null, 2));
execFileSync("node", [join(ROOT, "scripts", "edit-take.mjs"), file], {
  cwd: ROOT,
  stdio: "inherit",
});
