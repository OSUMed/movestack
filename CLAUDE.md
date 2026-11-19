# MoveStack

Personal mobility and functional-training practice tracker. Product vision: `docs/product.md`. Deployment: `docs/deployment.md`.

Developed incrementally alongside Ed Donner's AI-Native Software Engineer and AI Agents courses. Build only what the current step needs. Do not add features, abstractions, or infrastructure ahead of need.

## Stack

| Layer                 | Tech                                                                                                                           |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Frontend (`apps/web`) | Next.js 16 App Router (static export), React 19, shadcn/ui (Base UI), Tailwind CSS 4, next-themes, TanStack Query 5, Zustand 5 |
| Backend (`apps/api`)  | NestJS 12 (ESM), Prisma 7 with the `pg` driver adapter, Zod env validation                                                     |
| Database              | PostgreSQL 17: Docker Compose locally (port 5433), Supabase in production                                                      |
| Hosting               | Vercel (web), Render Free (api), Supabase Free (db)                                                                            |
| Tooling               | npm workspaces, TypeScript 6 strict, ESLint 9, Prettier, Vitest                                                                |

Node 24 (`.nvmrc`). Run `nvm use` first.

These versions are newer than most training data. Check the bundled docs before writing framework code: `node_modules/next/dist/docs/` (see `apps/web/AGENTS.md`, maintained by `next dev`) and https://docs.nestjs.com/llms.txt.

## Structure

```text
apps/web/src/
  app/          routes, layout, providers (QueryClient and next-themes)
  components/   feature folders plus shared shadcn primitives in ui/
  hooks/        TanStack Query hooks (useX), one per resource
  services/     apiClient.ts, the only place that calls fetch
  app/globals.css semantic light/dark design tokens
apps/api/src/
  <feature>/    module + controller + service (+ .spec.ts)
  prisma/       global PrismaService
  config/env.ts Zod schema for all environment variables
  generated/    Prisma client (gitignored, created by `prisma generate`)
apps/api/prisma/ schema.prisma, migrations/
```

## Course development workflow

`npm run dev` starts only the local frontend, using the production Render API and existing Supabase project. No separate development Supabase project is needed yet. Local UI changes affect shared production data. `dev:local` and database tests remain optional isolated local workflows.

## Frontend rules

- Next.js is a client-side React shell. **No** API routes, Server Actions, or server-side data fetching. `output: 'export'` must keep building.
- Data flow: component, then hook (`useQuery`/`useMutation`), then `apiClient`, then NestJS.
- Server state lives in TanStack Query only. Zustand holds shared client-only UI state. Never copy query data into Zustand.
- Prefer local `useState`. Create a Zustand store only when state is truly shared across distant components.
- Add `'use client'` only to components that need hooks, providers, or interactivity.
- Use Next.js routing only. Do not add React Router.
- Use shadcn/ui (Rhea preset `b3a1K2PIZc`, Base UI) and Lucide icons. Do not add MUI or a competing UI library.
- Use Tailwind utilities and semantic tokens in `app/globals.css`; preserve light, dark, and system themes through next-themes.
- Keep form state in conditionally mounted form children so reopening initializes current values without state-setting effects.

## Known frontend limitation

Exercise detail cannot list collection memberships: the API has no reverse-lookup endpoint. Do not fabricate memberships or substitute local-only data.

## Backend rules

- NestJS owns business logic, persistence, auth (later), and AI orchestration (later).
- Use standard Nest structure: feature module, controller (HTTP only), service (logic), and DI. No GraphQL or microservices.
- ESM: relative imports end in `.js`. Use `import.meta.dirname`, not `__dirname`.
- Add every new env var to `src/config/env.ts` and to `.env.example`. Read it through `ConfigService<Env, true>`.
- `/health` is liveness and must never touch the DB. `/ready` checks the DB and returns 503 on failure.

## Database and migrations

- Change `prisma/schema.prisma`, then run `npm run db:migrate -- --name <change>`, and commit the migration folder.
- Never edit applied migrations. Never run `migrate reset` or `db push` against Supabase.
- Production applies migrations with `prisma migrate deploy` during the Render build, never at app startup.
- Secrets live only in `.env` (gitignored) and hosting dashboards. Commit only `.env.example`.
- Every table has RLS policies, scoped `private` to its owner (`auth.uid()`). NestJS's own DB connection bypasses RLS — RLS is defense-in-depth, not the current access control. Cross-table ownership rules (e.g. "can't add someone else's exercise to your collection") are enforced by triggers, not RLS, because triggers apply to every role. See `docs/schema.md`.
- `prisma/local-auth-stub.sql` and `prisma/local-grants.sql` stand in for Supabase's `auth` schema locally. **Never run either against Supabase** — real Supabase already has the genuine thing. One-time local setup: `npm run db:local-setup -w apps/api`.

## Testing and validation

Before considering work done, run from the repo root:

```bash
npm run check   # format:check, lint, typecheck, test, build
npm run test:e2e
```

- Tests use Vitest in both apps (`vi.fn()`, not `jest.fn()`).
- Write API unit tests for services and controllers. E2E tests use supertest with Prisma stubbed.
- Write web tests with Testing Library against behavior, and mock `fetch` rather than hooks.
- Add tests with each feature. Verify real behavior (run the app, hit the endpoint) before claiming it works.

## Known version pins

- TypeScript `~6.0`: typescript-eslint does not support TS 7 yet.
- ESLint 9: eslint-config-next's React plugins do not support ESLint 10 yet.
- Prisma 7.x stable: npm `latest` currently points to an 8.0 release candidate.
