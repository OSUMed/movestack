# Deploy Cheat Sheet

Quick reference for day-to-day deploys. For initial setup details, see [deployment.md](deployment.md).

## Live URLs

| Service | URL |
|---|---|
| Frontend (Vercel) | https://movestack-five.vercel.app |
| Backend (Render) | https://movestack-api.onrender.com |
| Database | Supabase (dashboard only, never public) |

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

| You changed... | Do this |
|---|---|
| A new environment variable in `env.ts` | Add it in Render dashboard → Environment |
| The frontend's API URL changes (new Render URL) | Update `NEXT_PUBLIC_API_URL` in Vercel |
| The frontend's deployed URL changes (new Vercel URL) | Update `CORS_ORIGINS` in Render |
| Database schema (`schema.prisma`) | See "Migrations" below |

## Migrations

Migrations run automatically during Render's build step (`prisma migrate deploy`). You don't run them manually in production.

Locally, after changing `schema.prisma`:
```bash
npm run db:migrate -- --name <short-description>
```
Commit the generated migration folder — Render applies it on next deploy.

## Local development

Local dev uses your own Postgres in Docker, NOT Supabase.

```bash
npm run db:up      # start local Postgres (localhost:5433)
npm run dev        # API on :3001, web on :3000
```

`apps/api/.env` should have:
```
DATABASE_URL=postgresql://movestack:movestack@localhost:5433/movestack
```

Never point your local `.env` at the Supabase URL for everyday work — it's slower and risks touching production data.

## Troubleshooting

- **Render build fails on CORS_ORIGINS**: it's required in production. Set it in Render's Environment tab.
- **Frontend shows "API unreachable"**: check `NEXT_PUBLIC_API_URL` in Vercel matches the Render URL, and `CORS_ORIGINS` in Render matches the Vercel URL.
- **Render app sleeps**: free tier sleeps after ~15 min idle. First request after sleep takes up to a minute — this is normal, the frontend shows a "waking up" message.
