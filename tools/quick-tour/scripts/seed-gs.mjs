// Resets the demo account to the Getting Started starting state, through the
// normal MoveKeep API (never the database directly). Only the demo account is
// touched; the Quick Tour seed (seed.mjs) is separate and unchanged.
//
// Starting state, chosen so every number in the video is a genuine result:
// - Shoulder mobility: no weekly target yet (chapter 1 sets it to 2).
// - Single-leg balance: no individual target yet (chapter 4 sets it to 2);
//   its collection, Balance & Single-leg Control, has a target of 1 and no
//   practice this week, so one check-off visibly advances both goals.
// - Today: Dead bugs and Thoracic rotations, day not started.
// - No practice in the last four weeks; Calf raises is logged on camera as
//   past practice. No "Band pull-aparts" yet (chapter 5 adds it).
import { demoApi, signIn } from "./env.mjs";

const EXERCISES = {
  // Foundations key: [display name, priority, individual weekly target]
  dead_bug: ["Dead bugs", 4, 2],
  open_book: ["Thoracic rotations", 4, 2],
  serratus_wall_slide: ["Wall slides", 3, 0],
  active_shoulder_rotation: ["Shoulder rotations", 3, 0],
  single_leg_stance: ["Single-leg balance", 2, 0],
  straight_knee_calf_raise: ["Calf raises", 2, 1],
};
const TODAY = ["dead_bug", "open_book"];
const COLLECTION_TARGETS = {
  shoulder_mobility_rotation: 0,
  balance_single_leg: 1,
  abdominal_trunk_strength: 2,
};

const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const { token, userId } = await signIn();
const api = demoApi(token);
const q = (params) => new URLSearchParams(params).toString();
const addDays = (date, n) => {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

// 1. The day: back to not started.
let day = await api("GET", `/day?${q({ timezone })}`);
const today = day.behavioralDate;
if (day.status !== "not_started")
  day = await api("POST", "/day/restart", { timezone, behavioralDate: today });

// 2. Practice in the last four weeks: removed.
let removed = 0;
for (let w = 0; w <= 4; w++)
  for (const log of await api(
    "GET",
    `/practice/week?${q({ date: addDays(today, -7 * w), timezone })}`,
  )) {
    await api("DELETE", `/practice/logs/${log.id}`);
    removed++;
  }

// 3. Today and Plan: emptied.
for (const item of await api("GET", `/practice/today?${q({ date: today })}`))
  await api("DELETE", `/practice/today/${item.id}`);
await api("POST", "/plan/clear", { scope: "future", timezone });
await api("POST", "/plan/clear", { scope: "day", date: today });

// 4. Foundations installed (idempotent).
await api("POST", "/foundations/install", { dryRun: false, resolutions: {} });

// 5. Exercises: names, priorities and individual targets; the exercise added
// on camera in a previous take is removed.
let exercises = await api("GET", "/exercises?status=all");
if (exercises.some((e) => e.ownerId !== userId))
  throw new Error("The demo exercise list returned an unexpected owner.");
const keyOf = (e) => e.metadata?.foundationKey ?? e.metadata?.quickTourKey;
// Renaming a Foundations exercise makes the next install add a fresh copy, so
// earlier seed runs left unkeyed same-named copies behind. Keep only the
// keyed exercise for each demo name (demo account only).
const demoNames = new Set(Object.values(EXERCISES).map(([name]) => name));
const stale = exercises.filter(
  (e) =>
    e.name.startsWith("Band pull-apart") ||
    (demoNames.has(e.name) && !keyOf(e)),
);
for (const e of stale) await api("DELETE", `/exercises/${e.id}`);
exercises = exercises.filter((e) => !stale.includes(e));
const byKey = new Map(exercises.filter(keyOf).map((e) => [keyOf(e), e]));
const pick = (key) => {
  const e = byKey.get(key);
  if (!e) throw new Error(`Foundations exercise not found: ${key}`);
  return e;
};
for (const [key, [name]] of Object.entries(EXERCISES))
  if (pick(key).name !== name)
    await api("PATCH", `/exercises/${pick(key).id}`, { name });
await api("PATCH", "/exercises/bulk/update", {
  updates: exercises.map((e) => {
    const demo = EXERCISES[keyOf(e)];
    return {
      id: e.id,
      priority: demo?.[1] ?? 0,
      targetPerWeek: demo?.[2] ?? 0,
      ...(demo ? { archived: false } : {}),
    };
  }),
});

// 6. Collections: weekly targets; Shoulder mobility keeps its short name.
for (const c of await api("GET", "/collections")) {
  const key = c.metadata?.foundation?.key;
  if (!key) continue;
  await api("PATCH", `/collections/${c.id}`, {
    weeklyTarget: COLLECTION_TARGETS[key] ?? 0,
    priority: 0,
    sleeping: false,
    ...(key === "shoulder_mobility_rotation"
      ? { name: "Shoulder mobility" }
      : {}),
  });
}

// 6b. Memberships the story relies on (added once; never removed).
const MEMBERS = {
  balance_single_leg: ["single_leg_stance"],
  shoulder_mobility_rotation: [
    "active_shoulder_rotation",
    "serratus_wall_slide",
  ],
};
for (const c of await api("GET", "/collections")) {
  const wanted = MEMBERS[c.metadata?.foundation?.key];
  if (!wanted) continue;
  const detail = await api("GET", `/collections/${c.id}`);
  for (const key of wanted)
    if (!detail.exercises.some((m) => m.exerciseId === pick(key).id))
      await api("POST", `/collections/${c.id}/exercises`, {
        exerciseId: pick(key).id,
        position: detail.exercises.length,
      });
}

// 7. Today's queue.
await api("POST", "/practice/today", {
  exerciseIds: TODAY.map((k) => pick(k).id),
  date: today,
});

console.log(
  `Seeded Getting Started for ${today}: removed ${removed} logs and ` +
    `${stale.length} stale copies; Today = ` +
    `${TODAY.length} exercises; day ${day.status}.`,
);
