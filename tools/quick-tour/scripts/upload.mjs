// Uploads (or replaces) the rendered Quick Tour in the public `tutorials`
// bucket as the demo account, and prints the shareable URL. The object name
// is stable, so the app's link never changes; a short cache keeps
// replacements visible quickly.
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { ROOT, signIn, supabaseConfig } from "./env.mjs";

export const OBJECT = "movestack-quick-tour.mp4";
const file = process.argv[2] ?? join(ROOT, "out", "quick-tour.mp4");
const { url, key } = supabaseConfig();
const { token } = await signIn();
const bytes = readFileSync(file);

const res = await fetch(`${url}/storage/v1/object/tutorials/${OBJECT}`, {
  method: "POST",
  headers: {
    apikey: key,
    Authorization: `Bearer ${token}`,
    "Content-Type": "video/mp4",
    "Cache-Control": "max-age=300",
    "x-upsert": "true",
  },
  body: bytes,
});
if (!res.ok)
  throw new Error(`Upload failed (${res.status}): ${await res.text()}`);
const mb = (statSync(file).size / 1024 / 1024).toFixed(1);
console.log(`Uploaded ${mb} MB.`);
console.log(
  `Shareable URL: ${url}/storage/v1/object/public/tutorials/${OBJECT}`,
);
