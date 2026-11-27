# Deploy Cheat Sheet

Quick reference for day-to-day deploys. For initial setup details, see [deployment.md](deployment.md).

## Live URLs

| Service           | URL                                     |
| ----------------- | --------------------------------------- |
| Frontend (Vercel) | https://movestack-five.vercel.app       |
| Backend (Render)  | https://movestack-api.onrender.com      |
| Database          | Supabase (dashboard only, never public) |

Check backend is alive: `curl https://movestack-api.onrender.com/health`
Check backend can reach the database: `curl https://movestack-api.onrender.com/ready`

## Branch flow (api, web, mobile)

```text
feat/<name>  ->  dev  ->  main  ->  deploy          (API on Render, web on Vercel)
                            \-->  deploy-mobile     (mobile builds for TestFlight)
```

- `feat/<name>`: one branch per part of work. Mobile branches are `feat/mobile-<part>`.
- `dev`: shared integration branch. Merge every feature here first.
- `main`: stable, tested code. Merge `dev` in only when `npm run check` passes.
- `deploy`: merge `main` in to release the web app and API.
- `deploy-mobile`: merge `main` in to release a mobile build. Mobile releases need a paid Apple Developer account for TestFlight.

Merge with merge commits (`git merge --no-ff`) so history shows each part.

## How to deploy a change

```bash
git checkout deploy
git merge main          # or just commit directly on deploy
git push origin deploy
```

Pushing to the `deploy` branch auto-deploys both:

- **Render** rebuilds and redeploys the API
- **Vercel** rebuilds and redeploys the frontend

Watch progress in each dashboard. No manual steps needed for normal code changes.

## When you DO need a manual step

| You changed...                                       | Do this                                  |
| ---------------------------------------------------- | ---------------------------------------- |
| A new environment variable in `env.ts`               | Add it in Render dashboard → Environment |
| The frontend's API URL changes (new Render URL)      | Update `NEXT_PUBLIC_API_URL` in Vercel   |
| The frontend's deployed URL changes (new Vercel URL) | Update `CORS_ORIGINS` in Render          |
| Database schema (`schema.prisma`)                    | See "Migrations" below                   |

## Migrations

Migrations run automatically during Render's build step (`prisma migrate deploy`). You don't run them manually in production.

Locally, after changing `schema.prisma`:

```bash
npm run db:migrate -- --name <short-description>
```

Commit the generated migration folder — Render applies it on next deploy.

## Local development

For this course project, local and deployed frontends share the production Render API and Supabase data.

1. Set `NEXT_PUBLIC_API_URL=https://movestack-api.onrender.com` in `apps/web/.env.local`.
2. Use the same Supabase project URL and publishable key as Vercel.
3. Run `npm run dev` and open http://localhost:3000.

Render's `CORS_ORIGINS` must include `https://movestack-five.vercel.app,http://localhost:3000`.
No Docker or local API is needed for this workflow. Local changes affect production data.
The optional `npm run dev:local` and automated database tests retain local Postgres for isolated testing.

## Troubleshooting

- **Render build fails on CORS_ORIGINS**: it's required in production. Set it in Render's Environment tab.
- **Frontend shows "API unreachable"**: check `NEXT_PUBLIC_API_URL` in Vercel matches the Render URL, and `CORS_ORIGINS` in Render matches the Vercel URL.
- **Render app sleeps**: free tier sleeps after ~15 min idle. First request after sleep takes up to a minute — this is normal, the frontend shows a "waking up" message.

- **Render fails env validation for SUPABASE_URL**: the API requires `SUPABASE_URL=https://wujaixtozyjfthofmrbu.supabase.co`. The `NEXT_PUBLIC_` prefix belongs only to Vercel/frontend variables.
- **Vercel serves an older build**: confirm the Production Branch is `deploy`, and compare the latest deployment commit with `git rev-parse deploy`.
