// Records the five Quick Tour chapters on the recording simulator, in one pass:
// the demo account is re-seeded first, then each chapter continues from the
// state the previous one left (start the day, tick two exercises, focus on the
// last, drag onto the Plan and reschedule it, end the day). Each chapter is its recording in
// public/recordings/<name>.mp4 with a touch log in <name>.json.
//
// Every interaction is a real tap or swipe on a real control, found by its
// accessibility label. Setup and tidy-up between chapters happen while not
// recording. Never navigate to Settings > Account here: it shows the demo
// email, which contains the owner's name.
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { demoAccount, demoApi, ROOT, signIn } from "./env.mjs";
import {
  BUNDLE,
  cleanStatusBar,
  describe,
  find,
  mark,
  openUrl,
  relaunch,
  sleep,
  startRecording,
  stopRecording,
  swipe,
  tap,
  UDID,
} from "./sim.mjs";

const TAB = {
  today: "brightness higher, brightness higher, Today",
  focus: "scope, scope, Focus",
  plan: "calendar, calendar, Plan",
  analytics: "chart column, chart column, Analytics",
};

/** Slides a pill handle (Start day / End day) from its left end to the right. */
async function slide(label) {
  const pill = await find(label);
  const y = pill.frame.y + pill.frame.height / 2;
  const fromX = pill.frame.x + pill.frame.height / 2;
  await swipe(fromX, y, pill.frame.x + pill.frame.width - 10, y, 0.6, label);
}

/** Outlines an on-screen element for `d` seconds (drawn by the composition). */
async function highlight(match, d = 1.6) {
  const e = await find(match, { timeout: 4000 });
  mark("highlight", { ...e.frame, d, label: e.label });
}

/** An occasional subtle zoom while retaining the surrounding UI. */
async function zoomOn(match, scale = 1.12, d = 2.6) {
  const e = await find(match, { timeout: 4000 });
  mark("zoom", { x: e.x, y: e.y, scale, d, label: e.label });
}

function dayLabel(date) {
  return new Date(`${date}T12:00:00`).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

async function dayColumn(date) {
  const label = dayLabel(date);
  return find(new RegExp(`^${label}, \\d+ scheduled$`));
}

/** The native drag grip is 44 points wide, immediately after the accessible
 * row body. Drag into the card area, below the destination's date header. */
async function dragToDay(row, date) {
  const day = await dayColumn(date);
  const grip = row.frame.x + row.frame.width + 22;
  if (grip < 0 || grip > 402 || day.x < 0 || day.x > 402)
    throw new Error("The Plan grip and destination must both be on screen.");
  await swipe(
    grip,
    row.y,
    day.x,
    day.frame.y + day.frame.height + 49,
    1,
    row.label,
  );
}

async function chapter(name, body) {
  console.log(`Recording ${name} ...`);
  await startRecording(name);
  let meta;
  try {
    await sleep(700);
    mark("begin");
    await body();
    mark("end");
    await sleep(300);
  } finally {
    meta = await stopRecording();
  }
  console.log(
    `  ${meta.duration.toFixed(1)} s, ${meta.events.length} events -> public/recordings/${name}.mp4`,
  );
}

// ---- Setup (not recorded) -------------------------------------------------

console.log(`Verifying the demo session on simulator ${UDID}.`);
await cleanStatusBar();
await relaunch();
await openUrl(`${BUNDLE}://settings?section=account`);
await tap("Open", { timeout: 8000 }).catch(() => {});
await find(demoAccount().DEMO_EMAIL, { timeout: 12000, onScreen: false }).catch(
  () => {
    throw new Error(
      "Sign the recording simulator into the dedicated demo account first.",
    );
  },
);
await relaunch();
await tap(TAB.focus).catch(() => {});
await tap("End", { type: "Button", timeout: 900 }).catch(() => {});
await tap("Clear Focus", { timeout: 900 }).catch(() => {});

console.log("Seeding the demo account.");
execFileSync(process.execPath, [join(ROOT, "scripts", "seed.mjs")], {
  stdio: "inherit",
});
const api = demoApi((await signIn()).token);
const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const { behavioralDate: today } = await api(
  "GET",
  `/day?timezone=${encodeURIComponent(timezone)}`,
);
const tomorrow = new Date(Date.parse(today) + 86_400_000)
  .toISOString()
  .slice(0, 10);

await relaunch();
await find("Start day", { timeout: 30000 });
await sleep(1500);

// ---- 1. Start your day ----------------------------------------------------

await chapter("1-start-your-day", async () => {
  await sleep(800);
  await slide("Start day");
  await sleep(3200); // the celebration falls and the day settles
  await highlight("Up next: Wall slides");
  await sleep(1800);
});

// ---- 2. Practice ----------------------------------------------------------

await chapter("2-practice", async () => {
  await tap("Mark Wall slides done");
  await sleep(1500);
  await tap("Mark Dead bugs done");
  await sleep(1800); // both fold into Completed
  await tap(/^Suggested for you/);
  await sleep(1200);
  await zoomOn("Add Calf raises to Today", 1.1, 2.4);
  await sleep(300);
  await highlight("Add Calf raises to Today", 1.4);
  await sleep(1600);
});
const [coverage, stats] = await Promise.all([
  api("GET", `/foundations/overview?timezone=${encodeURIComponent(timezone)}`),
  api(
    "GET",
    `/practice/stats?date=${today}&timezone=${encodeURIComponent(timezone)}`,
  ),
]);
if (
  !coverage.collections.some(
    (c) => c.name === "Shoulder mobility" && c.covered,
  ) ||
  !stats.some((e) => e.name === "Wall slides" && e.weekCount >= 1)
)
  throw new Error("Wall slides did not advance both demo goals.");
await tap(/^Suggested for you/); // collapse again

// ---- 3. Focus -------------------------------------------------------------

await chapter("3-focus", async () => {
  await tap(/^play, Focus on what's left/);
  await sleep(1400);
  await tap(TAB.focus);
  await sleep(1400);
  await tap(/^Start focus with/);
  await sleep(1600);
  await tap("Start", { type: "Button" });
  await sleep(300);
  await zoomOn(/^\d\d:\d\d$/, 1.12, 2.6);
  await sleep(2700); // the countdown runs
  await tap("Log practice");
  await sleep(2000);
});
await tap("End", { type: "Button" });
await sleep(800);

// ---- 4. Plan --------------------------------------------------------------

await chapter("4-plan", async () => {
  await tap(TAB.plan);
  await sleep(950);
  await tap(/^Suggested Exercises(?:, Forward)?$/);
  await sleep(700);
  const library = await find(/^Calf raises(?:,|$)/);
  await dragToDay(library, tomorrow);
  await sleep(1050);
  const initialPlan = await api("GET", `/plan?start=${today}&end=${tomorrow}`);
  const scheduled = initialPlan.find(
    (item) =>
      item.exercise?.name === "Calf raises" &&
      item.date.slice(0, 10) === tomorrow,
  );
  if (!scheduled) throw new Error("Library drag did not schedule Calf raises.");
  const boardRow = (await describe()).find(
    (e) =>
      /^Calf raises(?:,|$)/.test(e.label) &&
      e.y > library.y + 110 &&
      e.x > 0 &&
      e.x < 402,
  );
  if (!boardRow)
    throw new Error("The scheduled calf raise card is not visible.");
  await dragToDay(boardRow, today);
  await sleep(1200);
  const finalPlan = await api("GET", `/plan?start=${today}&end=${tomorrow}`);
  if (
    !finalPlan.some(
      (item) => item.id === scheduled.id && item.date.slice(0, 10) === today,
    )
  )
    throw new Error("Board drag did not move the existing Calf raises card.");
  await highlight(new RegExp(`^${dayLabel(today)}, \\d+ scheduled$`));
  await sleep(1100);
});
await tap("Back in Plan library").catch(() => {});

// ---- 5. Progress ----------------------------------------------------------

await tap(TAB.today);
await sleep(1500);
await chapter("5-progress", async () => {
  const handle = await find("End your day");
  await swipe(
    handle.x,
    handle.y,
    handle.x,
    handle.y - 380,
    0.7,
    "End your day",
  );
  await sleep(1200);
  await slide("End day");
  await sleep(3700);
  await zoomOn(/^Weekly targets:/, 1.1, 1.8);
  await highlight(/^Weekly targets:/, 1.6);
  await sleep(1500);
  await tap(TAB.analytics);
  await sleep(750);
  await tap(/^Foundations, \d+ of \d+ covered/);
  await sleep(700);
  await highlight(/^Shoulder mobility\./, 1.7);
  await sleep(1500);
});
await tap("(tabs)").catch(() => {});

console.log(
  "Done. Preview with `npm run studio`, render with `npm run tour:render`.",
);
