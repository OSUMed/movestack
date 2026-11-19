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

Local dev uses your own Postgres in Docker, NOT Supabase.

**Starting work:**

1. Open the Docker Desktop app (needs to be running)
2. `npm run db:up` — starts the Postgres container
3. `npm run dev` — starts both API (:3001) and web (:3000)

**Stopping work:**

- `Ctrl+C` to stop the dev servers
- `npm run db:down` to stop Postgres (optional — fine to leave it running between sessions)

### Switching to native Homebrew Postgres instead of Docker

You already have `postgresql@14` installed via Homebrew, running on the default port 5432. To use it instead of Docker:

1. Make sure it's running:
   ```bash
   brew services start postgresql@14
   ```
2. Create a database and matching user (one-time setup):
   ```bash
   createuser -s movestack
   createdb movestack -O movestack
   psql -d postgres -c "ALTER USER movestack WITH PASSWORD 'movestack';"
   ```
3. Update `apps/api/.env`:
   ```
   DATABASE_URL=postgresql://movestack:movestack@localhost:5432/movestack
   ```
   (Note: port **5432**, not 5433 — Docker's port was offset specifically to avoid clashing with this Homebrew install.)
4. Skip `npm run db:up` / `npm run db:down` entirely — just make sure the Homebrew service is running (`brew services list` to check).

To switch back to Docker later, revert `DATABASE_URL` to port `5433` and resume using `npm run db:up`.

`apps/api/.env` should have:

```
DATABASE_URL=postgresql://movestack:movestack@localhost:5433/movestack
```

Never point your local `.env` at the Supabase URL for everyday work — it's slower and risks touching production data.

## Troubleshooting

- **Render build fails on CORS_ORIGINS**: it's required in production. Set it in Render's Environment tab.
- **Frontend shows "API unreachable"**: check `NEXT_PUBLIC_API_URL` in Vercel matches the Render URL, and `CORS_ORIGINS` in Render matches the Vercel URL.
- **Render app sleeps**: free tier sleeps after ~15 min idle. First request after sleep takes up to a minute — this is normal, the frontend shows a "waking up" message.

- **Render fails env validation for SUPABASE_URL**: the API requires `SUPABASE_URL=https://wujaixtozyjfthofmrbu.supabase.co`. The `NEXT_PUBLIC_` prefix belongs only to Vercel/frontend variables.
- **Vercel serves an older build**: confirm the Production Branch is `deploy`, and compare the latest deployment commit with `git rev-parse deploy`.
