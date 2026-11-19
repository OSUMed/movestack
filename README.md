# MoveStack

A movement practice tracker for mobility exercises, workout drills, and coaching insights.

Next.js (static) + shadcn/Tailwind frontend, NestJS + Prisma API, PostgreSQL. See [CLAUDE.md](CLAUDE.md) for architecture and conventions, [docs/product.md](docs/product.md) for the product vision, and [docs/deployment.md](docs/deployment.md) for hosting.

## Local setup

Requires Node 24 (`nvm use`). Local and deployed frontends use the same production Render API and Supabase project for this course project.

```bash
npm install
cp apps/web/.env.example apps/web/.env.local # only if not already configured
# Set the existing Supabase project URL and publishable key in .env.local.
npm run dev # web on :3000, using the production API
```

Visit http://localhost:3000. No local API or Docker is needed for everyday use. Changes made locally affect the same data as the deployed site.

`npm run dev:local` retains the optional local API/database workflow. Automated database tests still use isolated local Postgres; they must not run against production.

## Common commands

| Command                                 | Purpose                                                 |
| --------------------------------------- | ------------------------------------------------------- |
| `npm run check`                         | Format check, lint, typecheck, tests, production builds |
| `npm run test:e2e`                      | API end-to-end tests                                    |
| `npm run db:migrate -- --name <change>` | Create and apply a Prisma migration                     |
| `npm run db:down`                       | Stop the local database                                 |
