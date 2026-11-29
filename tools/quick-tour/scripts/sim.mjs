// Drives the iOS simulator for the Quick Tour: finds real controls by their
// accessibility labels (idb), taps / swipes / types like a person, records the
// screen (simctl), and logs every touch with its time in the recording, which
// the Remotion composition turns into touch indicators. Nothing is faked: the
// footage is the actual app responding to these interactions.
import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./env.mjs";

const run = promisify(execFile);
export const IDB =
  process.env.IDB ?? "/Users/srim/.pyenv/versions/3.11.0/bin/idb";
export const UDID =
  process.env.QUICK_TOUR_UDID ?? "E662D18A-2498-4A9B-9CE4-63A420058910";
export const BUNDLE = "com.movestack.mobile.fafi4";
export const RECORDINGS = join(ROOT, "public", "recordings");

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function idb(...args) {
  const { stdout } = await run(IDB, [...args, "--udid", UDID], {
    maxBuffer: 32 * 1024 * 1024,
  });
  return stdout;
}

/** Every element on screen with a label, in points. */
export async function describe() {
  const all = JSON.parse(await idb("ui", "describe-all"));
  return all
    .filter((e) => e.AXLabel)
    .map((e) => ({
      label: e.AXLabel,
      type: e.type,
      x: e.frame.x + e.frame.width / 2,
      y: e.frame.y + e.frame.height / 2,
      frame: e.frame,
    }));
}

/** The first on-screen element whose label matches, waiting for it to appear. */
export async function find(
  match,
  { timeout = 8000, type, onScreen = true } = {},
) {
  const test =
    match instanceof RegExp ? (l) => match.test(l) : (l) => l === match;
  const deadline = Date.now() + timeout;
  for (;;) {
    const hit = (await describe()).find(
      (e) =>
        test(e.label) &&
        (!type || e.type === type) &&
        (!onScreen || (e.x >= 0 && e.x <= 402 && e.y >= 0 && e.y <= 874)),
    );
    if (hit) return hit;
    if (Date.now() > deadline) throw new Error(`Not found on screen: ${match}`);
    await sleep(250);
  }
}

// ---- Recording, with a touch log on the same clock --------------------------

let recording = null;

export async function startRecording(name) {
  mkdirSync(RECORDINGS, { recursive: true });
  const file = join(RECORDINGS, `${name}.mp4`);
  const proc = spawn("xcrun", [
    "simctl",
    "io",
    UDID,
    "recordVideo",
    "--codec=h264",
    "--force",
    file,
  ]);
  const started = await new Promise((resolve, reject) => {
    const onData = (d) => {
      if (/Recording started/i.test(String(d))) resolve(Date.now());
    };
    proc.stderr.on("data", onData);
    proc.stdout.on("data", onData);
    proc.on("exit", (c) => reject(new Error(`recordVideo exited (${c})`)));
  });
  recording = { name, file, proc, started, events: [] };
  return recording;
}

const now = () => (recording ? (Date.now() - recording.started) / 1000 : 0);
const log = (event) =>
  recording?.events.push({ t: +now().toFixed(3), ...event });

/** Marks a moment the video should caption or zoom (no interaction). */
export const mark = (kind, data = {}) => log({ kind, ...data });

export async function stopRecording() {
  const r = recording;
  if (!r) return null;
  const duration = now();
  await new Promise((resolve) => {
    r.proc.on("exit", resolve);
    r.proc.kill("SIGINT");
  });
  recording = null;
  const meta = {
    name: r.name,
    duration: +duration.toFixed(3),
    events: r.events,
  };
  writeFileSync(
    join(RECORDINGS, `${r.name}.json`),
    JSON.stringify(meta, null, 2),
  );
  return meta;
}

// ---- Interactions ----------------------------------------------------------

export async function tapAt(x, y, label) {
  log({ kind: "tap", x, y, label });
  await idb("ui", "tap", String(Math.round(x)), String(Math.round(y)));
}

export async function tap(match, opts) {
  const e = await find(match, opts);
  await tapAt(e.x, e.y, e.label);
  return e;
}

export async function swipe(x, y, toX, toY, seconds = 0.5, label) {
  log({ kind: "swipe", x, y, toX, toY, d: seconds, label });
  await idb(
    "ui",
    "swipe",
    String(Math.round(x)),
    String(Math.round(y)),
    String(Math.round(toX)),
    String(Math.round(toY)),
    "--duration",
    String(seconds),
  );
}

export async function type(text) {
  await idb("ui", "text", text);
}

export async function openUrl(url) {
  await run("xcrun", ["simctl", "openurl", UDID, url]);
}

export async function relaunch() {
  await run("xcrun", ["simctl", "terminate", UDID, BUNDLE]).catch(() => {});
  await run("xcrun", ["simctl", "launch", UDID, BUNDLE]);
}

/** A clean, private status bar: 9:41, full signal and battery. */
export async function cleanStatusBar() {
  await run("xcrun", [
    "simctl",
    "status_bar",
    UDID,
    "override",
    "--time",
    "9:41",
    "--dataNetwork",
    "wifi",
    "--wifiMode",
    "active",
    "--wifiBars",
    "3",
    "--cellularMode",
    "active",
    "--cellularBars",
    "4",
    "--batteryState",
    "charged",
    "--batteryLevel",
    "100",
  ]);
}

export async function screenshot(file) {
  await run("xcrun", ["simctl", "io", UDID, "screenshot", file]);
}
