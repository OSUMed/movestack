// Shared configuration for the Quick Tour scripts. Reads the app's public
// Supabase settings and the demo account from gitignored env files; never
// prints secrets.
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const REPO = join(ROOT, "..", "..");
export const LOCAL_ENV = join(ROOT, ".env.local");
const TOUR_EMAIL = "srikanthsmedicherla+movestackdemo@gmail.com";
export const API_URL =
  process.env.QUICK_TOUR_API_URL ?? "https://movestack-api.onrender.com";

function parse(file) {
  if (!existsSync(file)) return {};
  return Object.fromEntries(
    readFileSync(file, "utf8")
      .split("\n")
      .map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/))
      .filter(Boolean)
      .map(([, k, v]) => [k, v.replace(/^['"]|['"]$/g, "")]),
  );
}

export function supabaseConfig() {
  const app = parse(join(REPO, "apps", "mobile", ".env.local"));
  const url = app.EXPO_PUBLIC_SUPABASE_URL;
  const key = app.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key)
    throw new Error(
      "Supabase URL / publishable key not found in apps/mobile/.env.local",
    );
  return { url: url.replace(/\/+$/, ""), key };
}

export function demoAccount() {
  return parse(LOCAL_ENV);
}

/** Signs in as the demo account and returns its access token and user id. */
export async function signIn() {
  const { url, key } = supabaseConfig();
  const { DEMO_EMAIL, DEMO_PASSWORD } = demoAccount();
  if (!DEMO_EMAIL || !DEMO_PASSWORD)
    throw new Error("No demo account yet: run `npm run tour:account` first.");
  if (DEMO_EMAIL.toLowerCase() !== TOUR_EMAIL)
    throw new Error(
      "Quick Tour operations require the dedicated demo account.",
    );
  const res = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: key, "Content-Type": "application/json" },
    body: JSON.stringify({ email: DEMO_EMAIL, password: DEMO_PASSWORD }),
  });
  const body = await res.json();
  if (!res.ok)
    throw new Error(
      `Demo sign-in failed (${res.status}): ${body.error_description ?? body.msg ?? "unknown"}`,
    );
  if (body.user?.email?.toLowerCase() !== TOUR_EMAIL)
    throw new Error("Supabase did not return the dedicated demo account.");
  return { token: body.access_token, userId: body.user.id };
}

export const demoApi = (token) => async (method, path, body) => {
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
};
