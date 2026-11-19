# Deployment

```text
Browser ──> Next.js static export (Vercel) ──REST──> NestJS (Render) ──> PostgreSQL (Supabase)
```

The browser talks only to NestJS. Database credentials exist only in the API's environment.

Status: configuration is prepared but **not yet deployed or verified**.

Deploy in this order: Supabase, then Render, then Vercel. Each step needs a URL from the one before it.

## 1. Supabase (PostgreSQL)

1. Create a project on the Free plan. Save the database password.
2. Open **Connect** and copy the **Session pooler** connection string.

| Connection         | Host / port                               | Use for MoveStack?                                                           |
| ------------------ | ----------------------------------------- | ---------------------------------------------------------------------------- |
| Direct             | `db.<ref>.supabase.co:5432`               | No. IPv6 only on the Free plan, and Render does not support outbound IPv6.   |
| Session pooler     | `aws-0-<region>.pooler.supabase.com:5432` | **Yes**, for both runtime and migrations.                                    |
| Transaction pooler | `...pooler.supabase.com:6543`             | No. It's meant for serverless functions. MoveStack runs a long-lived server. |

With the Session pooler, one URL serves both purposes, so `DIRECT_URL` can stay unset. Prisma CLI falls back to `DATABASE_URL`, as configured in `apps/api/prisma.config.ts`.

SSL: Supabase accepts TLS connections. We'll confirm and document the exact `sslmode` query parameter for the `pg` driver when we first connect to the real Supabase database. Until then it is unverified.

## 2. Render (NestJS API)

1. In Render, choose **New, then Blueprint**, and select this GitHub repository. Render reads `render.yaml`.
2. Set the secret environment variables when prompted:

| Variable       | Value                                                                                  |
| -------------- | -------------------------------------------------------------------------------------- |
| `DATABASE_URL` | Supabase Session pooler string, with your password                                     |
| `DIRECT_URL`   | Leave empty unless migrations need a different connection                              |
| `CORS_ORIGINS` | Your Vercel URL, e.g. `https://movestack.vercel.app`. Comma-separate multiple origins. |

3. Deploy, then verify:
   - `curl https://<service>.onrender.com/health` should return `{"status":"ok"}`.
   - `curl https://<service>.onrender.com/ready` should return `{"status":"ready","database":"up"}`.

What Render handles:

- **Port:** Render sets `PORT`. The API binds to `0.0.0.0:$PORT`.
- **Migrations:** `prisma migrate deploy` runs during the build, never at app startup. A failing migration fails the deploy, and the previous version keeps serving.
- **Health check:** the health check uses `/health`, not `/ready`, so a database outage does not trigger restarts.
- **Cold starts:** Free services sleep after about 15 minutes idle, and the first request can take up to a minute. The frontend retries with backoff and shows a "waking up" message.

## 3. Vercel (Next.js frontend)

1. Import the GitHub repository and set **Root Directory** to `apps/web`. Vercel detects Next.js and the npm workspace and installs from the repo root.
2. Leave the build and output settings at the defaults (`next build`). `output: 'export'` produces a static site, which Vercel serves from its CDN.
3. Set `NEXT_PUBLIC_API_URL` to the Render URL, e.g. `https://movestack-api.onrender.com`, for Production and Preview. The build fails on purpose if it is missing.
4. Deploy. Then add the Vercel URL to Render's `CORS_ORIGINS` if it isn't there yet.

Routing with static export:

- **Static routes:** Each route becomes an HTML file, and Vercel serves `/about` from `about.html`.
- **Dynamic routes:** `/exercises/[id]` needs `generateStaticParams`, or a query-parameter route such as `/exercise?id=...` read on the client.
- **Not available:** Server-only Next.js features such as API routes, Server Actions and request-time rendering don't work with static export. MoveStack doesn't use them, because NestJS owns the server side.

## Preview deployments and CORS

Vercel preview URLs change per branch, so they aren't in `CORS_ORIGINS` and their API calls are rejected. Add specific preview origins if you need them.
