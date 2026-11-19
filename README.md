# MoveStack

A movement practice tracker for mobility exercises, workout drills, and coaching insights.

Next.js (static) + MUI frontend, NestJS + Prisma API, PostgreSQL. See [CLAUDE.md](CLAUDE.md) for architecture and conventions, [docs/product.md](docs/product.md) for the product vision, and [docs/deployment.md](docs/deployment.md) for hosting.

## Local setup

Requires Node 24 (`nvm use`) and Docker.

```bash
npm install
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
npm run db:up        # Postgres on localhost:5433
npm run dev          # API on :3001, web on :3000
```

Visit http://localhost:3000. Check the API at http://localhost:3001/health and http://localhost:3001/ready.

## Common commands

| Command                                 | Purpose                                                 |
| --------------------------------------- | ------------------------------------------------------- |
| `npm run check`                         | Format check, lint, typecheck, tests, production builds |
| `npm run test:e2e`                      | API end-to-end tests                                    |
| `npm run db:migrate -- --name <change>` | Create and apply a Prisma migration                     |
| `npm run db:down`                       | Stop the local database                                 |
