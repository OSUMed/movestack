// Resets the Quick Tour demo account to the same starting state before every
// recording, through the normal MoveStack API (never the database directly):
// three approachable exercises on Today, one Plan card, and a few earlier
// practice days for the Weekly Journey. Foundations retain their normal rules.
// Only the demo account is touched.
import { randomUUID } from "node:crypto";
import { demoApi, signIn } from "./env.mjs";

/** Exercises scheduled on Today, by their stable Foundations key. */
const TODAY = ["serratus_wall_slide", "dead_bug", "open_book"];
const EXERCISES = {
  serratus_wall_slide: ["Wall slides", 5, 1],
  dead_bug: ["Dead bugs", 4, 2],
  open_book: ["Thoracic rotations", 4, 2],
  straight_knee_calf_raise: ["Calf raises", 5, 3],
  single_leg_stance: ["Single-leg balance", 3, 2],
  active_shoulder_rotation: ["Shoulder rotations", 3, 2],
  tour_hip_flexor_stretch: ["Hip flexor stretch", 4, 2],
};
/** Earlier practice this week: [Foundations key, days before today]. */
const EARLIER = [
  ["single_leg_stance", 2],
  ["dead_bug", 1],
];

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
for (let w = 0; w <= 4; w++) {
  const logs = await api(
    "GET",
    `/practice/week?${q({ date: addDays(today, -7 * w), timezone })}`,
  );
  for (const log of logs) {
    await api("DELETE", `/practice/logs/${log.id}`);
    removed++;
  }
}

// 3. Today and Plan: emptied.
for (const item of await api("GET", `/practice/today?${q({ date: today })}`))
  await api("DELETE", `/practice/today/${item.id}`);
await api("POST", "/plan/clear", { scope: "future", timezone });
await api("POST", "/plan/clear", { scope: "day", date: today });

// 4. Foundations (idempotent; keeps any edits).
await api("POST", "/foundations/install", { dryRun: false, resolutions: {} });

// 5. Configure demo copies only. A target of one for Wall slides and for
// Shoulder Mobility makes a single check-off count toward both goals.
const exercises = await api("GET", "/exercises?status=all");
if (exercises.some((e) => e.ownerId !== userId))
  throw new Error("The demo exercise list returned an unexpected owner.");
if (
  !exercises.some((e) => e.metadata?.quickTourKey === "tour_hip_flexor_stretch")
)
  exercises.push(
    await api("POST", "/exercises", {
      name: EXERCISES.tour_hip_flexor_stretch[0],
      description: "A gentle stretch at the front of the hip.",
      notes: "Stay tall and shift forward gently.",
      metadata: { quickTourKey: "tour_hip_flexor_stretch" },
    }),
  );
const keyFor = (e) => e.metadata?.quickTourKey ?? e.metadata?.foundationKey;
const byKey = new Map(exercises.filter(keyFor).map((e) => [keyFor(e), e]));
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
    const demo = Object.hasOwn(EXERCISES, keyFor(e))
      ? EXERCISES[keyFor(e)]
      : null;
    return {
      id: e.id,
      priority: demo?.[1] ?? 0,
      targetPerWeek: demo?.[2] ?? 0,
      ...(demo ? { archived: false } : {}),
    };
  }),
});

const collections = await api("GET", "/collections");
const shoulder = collections.find(
  (c) => c.metadata?.foundation?.key === "shoulder_mobility_rotation",
);
if (!shoulder || collections.some((c) => c.ownerId !== userId))
  throw new Error("Could not identify the demo's shoulder collection.");
for (const collection of collections) {
  const key = collection.metadata?.foundation?.key;
  const targets = {
    shoulder_mobility_rotation: 1,
    abdominal_trunk_strength: 2,
    balance_single_leg: 1,
  };
  const target = targets[key] ?? 0;
  if (key)
    await api("PATCH", `/collections/${collection.id}`, {
      weeklyTarget: target,
      priority: 0,
      sleeping: false,
      ...(collection.id === shoulder.id ? { name: "Shoulder mobility" } : {}),
    });
}
const shoulderDetail = await api("GET", `/collections/${shoulder.id}`);
const wallSlide = pick("serratus_wall_slide");
const members = shoulderDetail.exercises;
if (!members.some((member) => member.exerciseId === wallSlide.id))
  await api("POST", `/collections/${shoulder.id}/exercises`, {
    exerciseId: wallSlide.id,
    position: members.length,
  });
await api("POST", "/plan", {
  date: today,
  targetType: "exercise",
  targetId: pick("tour_hip_flexor_stretch").id,
});

await api("POST", "/practice/today", {
  exerciseIds: TODAY.map((k) => pick(k).id),
  date: today,
});
for (const [key, daysAgo] of EARLIER) {
  const date = addDays(today, -daysAgo);
  await api("POST", "/practice/historical", {
    exerciseId: pick(key).id,
    date,
    timezone,
    requestId: randomUUID(),
  });
}

const overview = await api("GET", `/foundations/overview?${q({ timezone })}`);
console.log(
  `Seeded demo account for ${today}: removed ${removed} logs; Today = ${TODAY.length} exercises; ` +
    `Foundations covered ${overview.covered} of ${overview.total} this week; day ${day.status}.`,
);
