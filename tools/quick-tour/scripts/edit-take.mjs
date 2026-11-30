/** Cut simulator wait time out of a recorded take, retaining the original footage
 * and remapping the real touch indicators onto the edited timeline.
 * Run with a manifest whose times are in seconds of the original recording.
 */
import { execFileSync } from "node:child_process";
import {
  constants,
  copyFileSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
  rmSync,
} from "node:fs";
import { join } from "node:path";
import { dir as compositor } from "@remotion/compositor-darwin-arm64";

const manifest = process.argv[2];
if (!manifest) throw new Error("Pass the timing manifest for this take.");

const take = JSON.parse(readFileSync(manifest, "utf8"));
const recordings = "public/recordings";
const raw = "out/raw";
const scratch = "out/edit";
const fps = 30;

function run(tool, args) {
  return execFileSync(join(compositor, tool), args, {
    env: { ...process.env, DYLD_LIBRARY_PATH: compositor },
    stdio: ["ignore", "pipe", "inherit"],
    encoding: "utf8",
  });
}

function encode(args) {
  run("ffmpeg", ["-nostdin", "-v", "error", "-y", ...args]);
}

mkdirSync(raw, { recursive: true });
mkdirSync(scratch, { recursive: true });

for (const [name, { cuts, events: overrides = {} }] of Object.entries(take)) {
  console.log(`Editing ${name}`);
  const sourceVideo = join(raw, `${name}.mp4`);
  const sourceLog = join(raw, `${name}.json`);
  const video = join(recordings, `${name}.mp4`);
  const log = join(recordings, `${name}.json`);

  // Exclusive copy keeps an unchanged source when the same edit is run again.
  for (const [from, to] of [
    [video, sourceVideo],
    [log, sourceLog],
  ]) {
    try {
      copyFileSync(from, to, constants.COPYFILE_EXCL);
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
    }
  }

  // Simulator video is variable frame rate, with sparse frames while idle.
  // Normalize first so the cut times match the review footage exactly.
  const normalized = join(scratch, `${name}-cfr.mp4`);
  const settings = [
    "-r",
    String(fps),
    "-c:v",
    "libx264",
    "-threads",
    "4",
    "-preset",
    "ultrafast",
    "-crf",
    "17",
    "-pix_fmt",
    "yuv420p",
    "-an",
  ];
  encode(["-threads", "3", "-i", sourceVideo, ...settings, normalized]);

  const source = JSON.parse(readFileSync(sourceLog, "utf8"));
  let duration = 0;
  const clips = cuts.map(([start, end], index) => {
    const frames = Math.round((end - start) * fps);
    const file = `${name}-${index}.mp4`;
    const path = join(scratch, file);
    encode([
      "-threads",
      "3",
      "-ss",
      String(start),
      "-i",
      normalized,
      "-frames:v",
      String(frames),
      ...settings,
      path,
    ]);
    const length = Number(
      run("ffprobe", [
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "default=noprint_wrappers=1:nokey=1",
        path,
      ]),
    );
    if (!Number.isFinite(length) || length <= 0) {
      throw new Error(`Empty cut for ${name} at ${start} seconds`);
    }
    const clip = { start, end: start + length, offset: duration, file };
    duration += length;
    return clip;
  });

  const events = source.events.flatMap((original, index) => {
    if (original.kind === "begin" || original.kind === "end") return [];
    const override = overrides[index];
    if (override === null) return [];
    const event = { ...original, ...override };
    const clip = clips.find(
      ({ start, end }) => event.t >= start && event.t < end,
    );
    if (!clip) return [];
    event.t = event.t - clip.start + clip.offset;
    if (event.d !== undefined) {
      event.d = Math.min(
        event.d,
        clip.end - clip.start + clip.offset - event.t,
      );
    }
    return [event];
  });

  const list = join(scratch, `${name}.txt`);
  writeFileSync(list, clips.map(({ file }) => `file '${file}'\n`).join(""));
  const edited = join(scratch, `${name}.mp4`);
  encode(["-f", "concat", "-safe", "0", "-i", list, "-c", "copy", edited]);
  renameSync(edited, video);
  writeFileSync(log, JSON.stringify({ ...source, duration, events }, null, 2));
  rmSync(normalized);
  for (const { file } of clips) rmSync(join(scratch, file));
  rmSync(list);
}
