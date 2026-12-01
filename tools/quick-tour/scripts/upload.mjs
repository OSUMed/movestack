// The app uses the stable public object. Named releases and the V1 backup
// can be uploaded separately and are never overwritten.
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { ROOT, signIn, supabaseConfig } from "./env.mjs";

const CURRENT = "movestack-quick-tour.mp4";
const GETTING_STARTED = "movekeep-getting-started.mp4";
/** The live objects the app plays; these are replaced in place. */
const LIVE = [CURRENT, GETTING_STARTED];
const object = process.argv[3] ?? CURRENT;
if (
  ![
    ...LIVE,
    "movestack-quick-tour-v1.mp4",
    "movestack-quick-tour-v2.mp4",
  ].includes(object)
)
  throw new Error("Unknown Quick Tour storage object.");
const file = process.argv[2] ?? join(ROOT, "out", "quick-tour.mp4");
const { url, key } = supabaseConfig();
const { token } = await signIn();
const bytes = readFileSync(file);

const res = await fetch(`${url}/storage/v1/object/tutorials/${object}`, {
  method: "POST",
  headers: {
    apikey: key,
    Authorization: `Bearer ${token}`,
    "Content-Type": "video/mp4",
    "Cache-Control": "max-age=300",
    "x-upsert": LIVE.includes(object) ? "true" : "false",
  },
  body: bytes,
});
if (!res.ok)
  throw new Error(`Upload failed (${res.status}): ${await res.text()}`);
const mb = (statSync(file).size / 1024 / 1024).toFixed(1);
console.log(`Uploaded ${mb} MB.`);
console.log(
  `Shareable URL: ${url}/storage/v1/object/public/tutorials/${object}`,
);
