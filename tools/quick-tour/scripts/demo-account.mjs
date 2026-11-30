// Creates the isolated Quick Tour demo account (once). Stores its credentials
// in tools/quick-tour/.env.local (gitignored, owner-only). Supabase requires
// the email to be confirmed before the account can sign in.
import { randomBytes } from "node:crypto";
import { chmodSync, writeFileSync } from "node:fs";
import { LOCAL_ENV, demoAccount, supabaseConfig } from "./env.mjs";

const email = process.argv[2];
const existing = demoAccount();
if (existing.DEMO_EMAIL) {
  console.log(`Demo account already set up: ${existing.DEMO_EMAIL}`);
  process.exit(0);
}
if (!email)
  throw new Error("Usage: node scripts/demo-account.mjs <demo email>");

const { url, key } = supabaseConfig();
const password = randomBytes(24).toString("base64url");
const res = await fetch(`${url}/auth/v1/signup`, {
  method: "POST",
  headers: { apikey: key, "Content-Type": "application/json" },
  body: JSON.stringify({ email, password }),
});
const body = await res.json();
if (!res.ok)
  throw new Error(
    `Sign-up failed (${res.status}): ${body.msg ?? body.error_description ?? "unknown"}`,
  );

writeFileSync(LOCAL_ENV, `DEMO_EMAIL=${email}\nDEMO_PASSWORD=${password}\n`);
chmodSync(LOCAL_ENV, 0o600);
const needsConfirm = !body.access_token && !body.session;
console.log(`Created demo account ${email}.`);
console.log(
  needsConfirm
    ? "Supabase sent a confirmation email to that address. Confirm it, then run `npm run tour:seed`."
    : "No confirmation needed. Next: `npm run tour:seed`.",
);
