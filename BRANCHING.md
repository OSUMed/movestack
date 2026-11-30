# Branching and shipping

How work moves from a change to your phone and to production. These are the
project's rules; agents (Claude, Codex) follow them too.

## Branches

| Branch                | Role                                                                                                              |
| --------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `dev`                 | Integration. All work lands here first.                                                                           |
| `main`                | The stable copy. Only `dev` is merged into it.                                                                    |
| `deploy`              | Production trigger. Only `main` is merged into it. Pushing it rebuilds the API (Render) and the web app (Vercel). |
| `feat/...`, `fix/...` | Feature and bugfix branches. They come off `dev` and merge back into `dev`.                                       |

Flow: `feat/...` or `fix/...` -> `dev` -> `main` -> `deploy`.

Mobile is not deployed through a branch. It is built by hand with Xcode from
the `dev` code and installed on the iPhone and the simulator.

## Doing a piece of work

1. Fetch, then branch from the latest `origin/dev`.
2. Make the change, with tests alongside it.
3. Run the checks: `npm run check`, plus `npm run test:e2e` for API work.
4. Commit only the files you changed (never a blind `git add -A`). End the
   commit message with the Co-Authored-By line.
5. Fetch again. If `dev` moved, rebase onto it so there are no conflicts.
6. Merge into `dev`.
7. Delete the finished branch.

## Shipping

- **Mobile-only change:** stop at `dev`, then build the phone from `dev`.
  Do not merge to `main` or `deploy`.
- **Backend or web change** (database, API routes, web pages):
  1. If there is a migration, back up the database first.
  2. Merge `dev` into `main` in a temporary worktree with `--no-ff`. Check
     there are no conflicts and that the tree matches `dev`.
  3. Merge `main` into `deploy` the same way. Pushing it starts the builds.
  4. Wait until the new route answers 401 (the migration has then run) and
     `/ready` answers 200.
  5. Then build the phone, if it depends on the new API.

## Rules

1. Never push to `main` or `deploy` without the owner's explicit go.
2. The API must be live before any phone build that needs it.
3. Never commit `node_modules` (`.gitignore` covers links as well as folders).
4. Never touch another agent's uncommitted files in a shared worktree.
5. Never run `migrate reset` or `db push` against Supabase, and never run the
   local auth stub or grants SQL against it.
6. Secrets live only in `.env` files and hosting dashboards.
7. Docs (`docs/`) stay out of git.

## Housekeeping

- Delete merged `feat/*` branches.
- A worktree that falls behind `dev` resets to `origin/dev` before it commits.
