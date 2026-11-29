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
untrusted browser origins are rejected.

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
   `http://127.0.0.1:3001/mcp` for local testing and the production HTTPS URL
   only after an approved deploy. Send the bearer header on every request.

**Claude.** In Customize → Connectors, add a custom connector with the public
HTTPS endpoint and add the `Authorization` request header with the value
`Bearer <PAT>`. This fixed-credential connection is for personal use.
Shared workspace connectors would give their users the mapped account's
access. Claude documents custom remote connectors on Free, Pro, Max, Ultra,
Team, and Enterprise, with one custom connector on Free and admin controls
on team plans. [Claude custom connector setup](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp)

**ChatGPT.** The custom connector form accepts OAuth or unauthenticated
connections and has no fixed bearer-token input. This PAT endpoint therefore
cannot be connected directly in ChatGPT. OpenAI documents full read/write MCP
support for eligible Business and Enterprise/Edu web workspaces and read/fetch
support for Pro. A supported OAuth design would be a separate milestone.
[ChatGPT availability](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt) · [Authentication options](https://developers.openai.com/api/docs/guides/custom-mcp-server) · [Fixed-token limitation](https://developers.openai.com/plugins/deploy/submission)

## Validation and deployment

The local SDK client tests discovery, authentication and REST guard isolation,
owner scoping, concurrent create retries, partial updates, additive membership,
and idempotent video attachment against real PostgreSQL. Client setup follows
official documentation. End-to-end Claude and ChatGPT connections remain
unverified.

Render serves `movestack-api` from `deploy`. After approval, configure the
two MCP values in the service dashboard, deploy through that branch, verify
`/ready`, then perform MCP discovery with the bearer header. Keep production
credentials out of repository files and shell history.

Phase 2 covers Plan, Today and practice logging. Phase 3 covers practice
history, analytics, Foundation Coverage and existing workout recommendations.
