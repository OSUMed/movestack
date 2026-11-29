// Resets the Quick Tour demo account to the same starting state before every
// recording, through the normal MoveStack API (never the database directly):
// the day not started, no plan, no Today items, no practice in the last four
// weeks, Foundations installed, three Foundation exercises on Today, and a
// few earlier practice days this week so the Weekly Journey starts mid-week.
// Only the demo account is touched.
import { randomUUID } from "node:crypto";
import { API_URL, signIn } from "./env.mjs";

/** Exercises scheduled on Today, by their stable Foundations key. */
const TODAY = ["toe_yoga", "dead_bug", "hip_90_90"];
/** Earlier practice this week: [Foundations key, days before today]. */
const EARLIER = [
  ["copenhagen_plank", 6],
  ["open_book", 4],
  ["scapular_pushup", 2],
];

const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const { token } = await signIn();

async function api(method, path, body) {
  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok)
    throw new Error(`${method} ${path} -> ${res.status}: ${await res.text()}`);
  return res.status === 204 ? null : res.json();
}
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

// 5. The demo's Today and earlier days, by Foundations key.
const exercises = await api("GET", "/exercises?status=all");
const byKey = new Map(
  exercises
    .filter((e) => e.metadata?.foundationKey)
    .map((e) => [e.metadata.foundationKey, e]),
);
const pick = (key) => {
  const e = byKey.get(key);
  if (!e) throw new Error(`Foundations exercise not found: ${key}`);
  return e;
};
await api("POST", "/practice/today", {
  exerciseIds: TODAY.map((k) => pick(k).id),
  date: today,
});
for (const [key, daysAgo] of EARLIER) {
  const date = addDays(today, -daysAgo);
  // Only days that fall in this Monday-Sunday week count toward it.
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
