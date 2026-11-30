# MoveStack MCP implementation handoff

Branch `feat/mcp-server` in `movestack-mcp-wt`, based on `origin/dev` at
`6adb851`. That revision already has the Foundations backend. The Plan and
Foundations worktrees are independent.

## Phase 1

The existing NestJS API serves `/mcp` using the official TypeScript MCP SDK
and stateless Streamable HTTP with JSON responses. POST requests carry
`Authorization: Bearer <PAT>` on every call, including discovery. The endpoint
uses its own guard and keeps the Supabase JWT guard for the REST API. The
guard checks the configured digest and resolves an existing profile. Tools
receive only the verified owner ID. The deployment assumes Render's HTTPS
ingress overwrites the forwarded scheme and is the only production ingress;
untrusted browser origins are rejected. [Render HTTPS proxy](https://render.com/tutorials/web-service-vs-static-site/web-services)

- `search_exercises`, `get_exercise`, `create_exercise`, `update_exercise`,
  `attach_exercise_video`.
- `list_collections`, `get_collection`, `add_exercise_to_collection`.
- `list_workouts`, `get_workout` for read-only template access.

Use exercise description for instructions, notes for cues, and existing
metadata keys for equipment and source URLs. Attach verified video URLs
with the media tool. Exercise creation reuses a single case-insensitive
same-name match and returns candidates when several exist. Genuine variants
can use distinct names. A transaction serializes competing MCP creates for
an owner. Metadata updates preserve unspecified top-level keys. Membership
assignment is additive and retryable. Repeating a video URL preserves the
original media entry. Native library tools keep their existing behavior.

The MCP module wires the existing feature modules. Shared changes are
limited to the AppModule import, configuration, and reuse-safe exercise and
collection operations. No database migration.

## Scheduling, practice and analytics

- `get_plan`, `schedule_plan_item`, and `modify_plan_item` work with Plan
  assignment IDs and explicit ISO dates. Plan holds exercise, collection
  and workout references. Same-date retries leave assignments in place.
- `get_today`, `add_exercises_to_today`, and `remove_today_assignment` use
  the separate Today exercise queue. Today returns completion status using
  existing statistics.
- `log_practice` uses the existing request ledger. Reuse the same UUID for a
  retry and create a fresh UUID for another legitimate completion. Current-day
  logging records the resolved behavioral date. A supplied date uses the native
  historical correction path for one exercise and preserves existing logs.
- `get_practice_history` returns paged date-stamped logs for up to 93 days.
  Exercise and collection filters use owner-scoped IDs and current membership.
  `get_practice_analytics` returns existing 7-, 14-, or 28-day comparison
  windows and last-practiced dates. There is no practice-duration field in
  the current log schema.
- `get_foundation_overview` exposes existing coverage and suggested workout
  reasons. It reports whether the account already has Foundations installed.

MCP defaults to the account's timezone (UTC when it is unset). Date-aware
tools accept an explicit IANA timezone where it applies, without changing
profile settings. Plan stores date-only assignments. Neither tool listing
nor media attachment fetches external URLs.

Integration points for future merges include the AppModule, Nest provider
exports for Plan and Practice, Plan's owner-locked move, and the shared
practice date and history methods. MCP relies on the Foundations module
already present in its base branch. No migration or recommendation
algorithm was added.

## Changed paths

- `apps/api/src/mcp/` contains the transport, guard, module, tool handlers,
  and shared input and result helpers.
- `apps/api/src/app.module.ts` and the API environment schema wire and
  configure MCP. The API workspace manifest and lockfile add the MCP SDK.
- The exercise, collection, day, Plan, and practice modules provide the
  shared service operations. The Foundations service is reused as shipped.
- `apps/api/test/mcp.e2e-spec.ts` exercises the endpoint through an SDK client.

## Configure and connect

1. Use Node 24.22.3 and the normal local database setup in the repository.
   For local trials, use an isolated test database and an existing local
   test profile. Enable the endpoint only where needed.
2. Generate 32 random bytes encoded as a 64-character hex PAT using a
   trusted local generator. Keep it in a password manager. Compute the
   lowercase hex SHA-256 digest of that exact token, with no trailing newline.
3. Set `MCP_OWNER_ID` to the existing Supabase Auth user ID (the
   `profiles.id` for that account) and `MCP_PAT_SHA256` to the digest in
   the API environment. The token itself belongs only in the client. Both
   variables are optional as a pair. Leaving them unset disables access.
   Rotate by replacing the digest and updating the client. Revoke by removing
   both variables and restarting the backend.
4. Use an SDK client or MCP Inspector with Streamable HTTP. Use
   `http://127.0.0.1:3001/mcp` locally. Production serves
   `https://movestack-api.onrender.com/mcp`. Send the bearer header on each
   request.

For production setup, find the existing MoveStack login under **Authentication
→ Users** in the Supabase dashboard and copy its **User UID**. On Render,
open **movestack-api → Environment** and add that UUID as `MCP_OWNER_ID`
and the digest as `MCP_PAT_SHA256` in the same edit. Choose **Save and deploy**
to apply both to the existing build. [Supabase users](https://supabase.com/docs/guides/auth/users) · [Render environment settings](https://render.com/docs/configure-environment-variables)

On macOS, generate a token and copy it directly to the clipboard:

```sh
mcp_token="$(openssl rand -hex 32)" && printf '%s' "$mcp_token" | pbcopy
```

Paste it into a password manager, then run the following in the same
terminal to copy the digest for Render:

```sh
printf '%s' "$mcp_token" | openssl dgst -sha256 -binary | xxd -p -c 32 | tr -d '\n' | pbcopy
unset mcp_token
```

**Claude.** In Customize → Connectors, add a custom connector with the public
HTTPS endpoint. Choose **No sign in** for OAuth configuration and add the
`Authorization` request header with the value `Bearer <PAT>`. Keep this
connector personal. Shared workspace connectors would give their users the
mapped account's access. Anthropic marks request headers as a limited beta.
If the field is unavailable, Claude Code supports a configured
`Authorization` header for Streamable HTTP. [Claude request headers](https://claude.com/docs/connectors/custom/add-unlisted#authenticate-with-request-headers) · [Claude Code MCP](https://code.claude.com/docs/en/mcp)

**ChatGPT.** The custom connector form accepts OAuth or unauthenticated
connections and has no fixed bearer-token input. This PAT endpoint therefore
cannot be connected directly in ChatGPT. OpenAI documents full read/write MCP
support for eligible Business and Enterprise/Edu web workspaces and read/fetch
support for Pro. A supported OAuth design would be a separate milestone.
[ChatGPT availability](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt) · [Authentication options](https://developers.openai.com/api/docs/guides/custom-mcp-server) · [Fixed-token limitation](https://developers.openai.com/plugins/deploy/submission)

## Validation and deployment

The local SDK client tests discovery, authentication and REST guard isolation,
owner scoping, concurrent create retries, partial updates, additive membership,
and idempotent video attachment against real PostgreSQL. The suite also
checks Plan moves and deletes, Today completion, log retries, history
pagination, and the existing analytics and Foundation recommendations.
All 21 API integration tests passed against a disposable local database.
`npm run check` passed formatting, lint, type checking, and API and web
builds. The workspace suites passed 520 tests with one mobile test skipped.
Client setup follows official documentation. End-to-end Claude and ChatGPT
connections remain unverified.

Render serves `movestack-api` from `deploy`. The approved release
`9d9fcc6` is live and includes the released Plan and Foundations changes.
Production `/health` and `/ready` returned HTTP 200. Exercises, Plan,
and Foundations protected routes returned their expected HTTP 401 without a
session, and the web origin's exercises preflight returned 204. The new
MCP route returned its own HTTP 401 with both absent and dummy credentials.
The release did not add either MCP environment value.

The first authenticated production request needs the owner to configure both
values. Test the personal Claude connection by listing collections with
`list_collections`. OAuth and ChatGPT are deferred.

## Invite a small group using Render

The API accepts up to four active accounts. The existing `MCP_OWNER_ID` and
`MCP_PAT_SHA256` pair still counts as one account. `MCP_USERS` is an optional
JSON array of up to four slots. Use `[null,null,null]` for three empty
slots alongside the existing account, or leave the variable unset.

To invite a user, replace a null with
`{"userId":"<Supabase Auth UID>","tokenSha256":"<64 lowercase hex characters>"}`
and choose **Save and deploy**. Each person needs a separately generated PAT,
which they paste into Claude's Authorization header. Only its SHA-256 digest
goes into Render. To revoke a token, remove that entry or replace it with null
and deploy again.
