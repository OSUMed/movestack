// Records the five Getting Started chapters on the recording simulator, in one
// pass after seed-gs.mjs. Each chapter is public/recordings/gs-<n>-<name>.mp4
// with its touch log. Every interaction is a real tap, swipe or keystroke on a
// real control, found by its accessibility label; setup between chapters is
// not recorded. Never open Settings > Account here: it shows the demo email.
//
// mark("caption", { label }) switches the chapter's caption at that moment.
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { ROOT } from "./env.mjs";
import {
  cleanStatusBar,
  describe,
  find,
  mark,
  relaunch,
  sleep,
  startRecording,
  stopRecording,
  swipe,
  tap,
  tapAt,
  typeInto,
  UDID,
} from "./sim.mjs";

const TAB = {
  today: "brightness higher, brightness higher, Today",
  exercises:
    "figure.strengthtraining.traditional, figure.strengthtraining.traditional, Exercises",
};

async function highlight(match, d = 1.6) {
  const e = await find(match, { timeout: 4000 });
  mark("highlight", { ...e.frame, d, label: e.label });
}
const caption = (label) => mark("caption", { label });

/** ONLY=gs-5-library,... re-records just those chapters. */
const ONLY = process.env.ONLY?.split(",");
const want = (name) => !ONLY || ONLY.includes(name);

/** Taps the + of a Priority / Weekly target stepper (its right end). */
async function stepUp(match) {
  const e = await find(match, { timeout: 4000 });
  const { x, y, width, height } = e.frame;
  await tapAt(x + width - 21, y + height / 2, e.label);
}

/** Slides a pill handle (Start day / End day) from left to right. */
async function slide(label) {
  const pill = await find(label, { timeout: 6000 });
  const y = pill.frame.y + pill.frame.height / 2;
  await swipe(
    pill.frame.x + pill.frame.height / 2,
    y,
    pill.frame.x + pill.frame.width - 10,
    y,
    0.6,
    label,
  );
}

/** The header back button of a pushed screen. */
async function back() {
  const all = await describe();
  const b = all.find((e) => e.type === "Button" && e.x < 70 && e.y < 120);
  if (!b) throw new Error("No back button on screen");
  await tapAt(b.x, b.y, "Back");
}

/** Scrolls until `match` is comfortably on screen. */
async function scrollTo(match) {
  for (let i = 0; i < 8; i++) {
    const e = await find(match, { timeout: 600 }).catch(() => null);
    if (e && e.y > 140 && e.y < 700) return e;
    await swipe(201, 650, 201, 330, 0.4);
    await sleep(800);
  }
  throw new Error(`Could not scroll to ${match}`);
}

/** The Exercises tab in a known mode with an empty search (both persist
 * across launches). */
async function exercisesTab(mode, segment) {
  await tap(TAB.exercises);
  await sleep(1200);
  await tap(mode, { type: "GenericElement" });
  await sleep(700);
  await tap(segment, { type: "Button" });
  await sleep(700);
  const clear = (await describe()).find(
    (e) => /clear/i.test(e.label) && e.y > 200 && e.y < 300,
  );
  if (clear) {
    await tapAt(clear.x, clear.y);
    await sleep(500);
  }
}

/** typeInto with one retry: clears the field and types again if idb dropped
 * keystrokes. */
async function typeField(label, text) {
  try {
    await typeInto(label, text);
  } catch {
    const clear = (await describe()).find((e) => e.label === "Clear text");
    if (clear) await tapAt(clear.x, clear.y);
    await sleep(500);
    await typeInto(label, text);
  }
}

/** Fresh launch on Today, then the given setup (none of it recorded). */
async function fresh(setup) {
  await relaunch();
  await find(/Start day|Day started|Day complete|Up next|Today/, {
    timeout: 30000,
  });
  await sleep(1500);
  if (setup) await setup();
  await sleep(800);
}

async function chapter(name, body) {
  console.log(`Recording ${name} ...`);
  await startRecording(name);
  await sleep(700);
  mark("begin");
  try {
    await body();
  } catch (error) {
    await stopRecording().catch(() => {});
    throw error;
  }
  mark("end");
  await sleep(300);
  const meta = await stopRecording();
  console.log(`  ${meta.duration.toFixed(1)} s, ${meta.events.length} events`);
}

console.log(`Seeding Getting Started, then driving simulator ${UDID}.`);
execFileSync("node", [join(ROOT, "scripts", "seed-gs.mjs")], {
  stdio: "inherit",
});
await cleanStatusBar();

// 1. Set your foundation: curated Foundations, then a collection's goal.
if (want("gs-1-foundation")) {
  await fresh(async () => {
    await exercisesTab("Edit", "Collections");
    await tap(/^All$/);
    await exercisesTab("Library", "Collections");
    await tap(/^All$/);
  });
  await chapter("gs-1-foundation", async () => {
    await sleep(1400);
    await tap(/^Foundations$/);
    await sleep(1800);
    caption("Set weekly goals for your collections.");
    await tap("Edit", { type: "GenericElement" });
    await sleep(1200);
    await typeField("Search collections", "Shoulder");
    await sleep(1000);
    await stepUp(/^Weekly target for Shoulder mobility/);
    await sleep(700);
    await stepUp(/^Weekly target for Shoulder mobility/);
    await sleep(500);
    await highlight(/^Weekly target for Shoulder mobility/, 1.6);
    await sleep(1800);
  });
}

// 2. Any member exercise advances the collection's goal.
if (want("gs-2-collection-goal")) {
  await fresh(async () => {
    await exercisesTab("Library", "Collections");
    await tap(/^Foundations$/);
    await sleep(800);
    await scrollTo(/^Shoulder mobility, /);
    await sleep(500);
    await tap(/^Shoulder mobility, /);
    await sleep(1500);
  });
  await chapter("gs-2-collection-goal", async () => {
    await sleep(1000);
    await highlight(/ this week$/, 1.4);
    await sleep(1600);
    await tap("Shoulder rotations", { type: "Button" });
    await sleep(1500);
    await tap("Just did it");
    await sleep(1500);
    await scrollTo("Shoulder mobility");
    await tap("Shoulder mobility", { type: "Button" });
    await sleep(1500);
    await highlight(/ this week$/, 1.6);
    await sleep(2000);
  });
}

// 3. The daily loop: start, check off, add a forgotten one, end the day.
if (want("gs-3-daily")) {
  await fresh();
  await chapter("gs-3-daily", async () => {
    await sleep(1800); // a moment to see Today before the gesture
    await slide("Start day");
    await sleep(2800);
    await tap("Mark Dead bugs done");
    await sleep(1200);
    await tap("Mark Thoracic rotations done");
    await sleep(1400);
    caption("Forgot to log one? Add it later.");
    await tap(TAB.exercises);
    await sleep(1000);
    await tap("Past practice");
    await sleep(1300);
    await typeField("Find an exercise", "Calf raises");
    await sleep(700);
    await tap("Previous week");
    await sleep(1000);
    await tap(/^Calf raises, Sunday/);
    await sleep(1500);
    caption("See your weekly progress.");
    await back();
    await sleep(900);
    await tap(TAB.today);
    await sleep(1300);
    const handle = await find("End your day", { timeout: 5000 });
    await swipe(
      handle.x,
      handle.y,
      handle.x,
      handle.y - 380,
      0.7,
      "End your day",
    );
    await sleep(1100);
    await slide("End day");
    await sleep(3300);
    await highlight(/^Weekly targets:/, 1.8);
    await sleep(2200);
  });
}

// 4. An individual goal on one exercise, credited alongside its collection.
if (want("gs-4-personal")) {
  await fresh(async () => {
    await exercisesTab("Library", "Exercises");
    await exercisesTab("Edit", "Exercises");
  });
  await chapter("gs-4-personal", async () => {
    await sleep(1000);
    await typeField("Search exercises", "Single-leg balance");
    await sleep(900);
    await stepUp(/^Weekly target for Single-leg balance/);
    await sleep(600);
    await stepUp(/^Weekly target for Single-leg balance/);
    await sleep(500);
    await highlight(/^Weekly target for Single-leg balance/, 1.3);
    await sleep(1200);
    await stepUp(/^Priority for Single-leg balance/);
    await sleep(500);
    await highlight(/^Priority for Single-leg balance/, 1.2);
    await sleep(1300);
    await tap(/^Save \d+ changes?$/);
    await sleep(1500);
    await tap("Library", { type: "GenericElement" });
    await sleep(900);
    await typeField("Search exercises", "Single-leg balance");
    await sleep(900);
    await tap(/^Single-leg balance\./);
    await sleep(1400);
    await tap("Just did it");
    await sleep(1500);
    await highlight(/planned practices$/, 1.5);
    await sleep(1200);
    caption("One check counts toward both goals.");
    await scrollTo("Balance & Single-leg Control");
    await tap("Balance & Single-leg Control", { type: "Button" });
    await sleep(1500);
    await highlight(/ this week$/, 1.6);
    await sleep(2000);
  });
}

// 5. Grow the library without adding obligations.
if (want("gs-5-library")) {
  await fresh(async () => {
    await exercisesTab("Library", "Exercises");
  });
  await chapter("gs-5-library", async () => {
    await sleep(1000);
    await tap("Add exercise or collection");
    await sleep(900);
    await tap("Add exercise");
    await sleep(1300);
    await typeField("Name", "Band pull-aparts");
    await sleep(600);
    await tap("Add to a collection");
    await sleep(1100);
    await tap("Shoulder mobility");
    await sleep(700);
    await tap("Done");
    await sleep(900);
    await highlight("Times per week: No weekly target", 1.6);
    await sleep(1700);
    await tap("Add exercise", { type: "Button" });
    await sleep(1600);
    await typeField("Search exercises", "Band");
    await sleep(1300);
    await highlight(/^Band pull-apart/, 1.8);
    await sleep(2200);
  });
}
console.log("Done. Render with `npm run gs:render`.");
