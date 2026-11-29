// Signs the recording simulator into the Quick Tour demo account through the
// app's own login screen. The password comes from .env.local and is typed into
// the simulator, never printed. Run after a fresh install or a sign-out.
import { demoAccount } from "./env.mjs";
import { find, relaunch, sleep, tap, typeInto, UDID } from "./sim.mjs";

const { DEMO_EMAIL, DEMO_PASSWORD } = demoAccount();
if (!DEMO_EMAIL || !DEMO_PASSWORD)
  throw new Error("No demo account yet: run `npm run tour:account` first.");

await relaunch();
const email = await find("Email", { type: "TextField", timeout: 20000 }).catch(
  () => null,
);
if (!email) {
  console.log(`Simulator ${UDID} shows no login screen; already signed in?`);
  process.exit(0);
}
await typeInto("Email", DEMO_EMAIL);
// The password typed correctly in testing; it is secure, so it can't be read
// back. If login fails, retry (the email check above rules out the email).
await typeInto("Password", DEMO_PASSWORD, { secure: true });
await tap("Log in", { type: "Button" });
await sleep(1500);
await find(/Today|Start day/i, { timeout: 20000 });
console.log(`Simulator ${UDID} is signed in as the demo account.`);
