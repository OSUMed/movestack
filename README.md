# MoveKeep

MoveKeep is a cross-platform exercise tracker initially built to help me stay consistent with my rehabilitation exercises.

The app focuses on exercise completion rather than traditional fitness metrics like reps and weights. It also provides a way to collect, organize, and regularly practice exercises learned from physical therapy, fitness classes, and online resources.

## Product Demo

- [Getting Started](https://wujaixtozyjfthofmrbu.supabase.co/storage/v1/object/public/tutorials/movekeep-getting-started-v3.mp4) — Quick guide on the workflow the app was built around.
- [Quick Tour](https://wujaixtozyjfthofmrbu.supabase.co/storage/v1/object/public/tutorials/movestack-quick-tour.mp4) — An overview of the application and its core features.

## Motivation

I started building MoveKeep after reinjuring myself due to not keeping up with my rehabilitation exercises.

I didn't need an application to track how much weight I lifted or how many reps I completed. I needed something that helped me stay consistent with the exercises themselves.

As I continued developing the app, I expanded it to accommodate exercises I learned from fitness classes, coaches, and social media. This eventually led to the development of an MCP server to make adding and organizing exercises easier.

## Core Features

- **Exercise Library:** Organize and manage exercises with customizable priorities and collections.
- **Daily Practice:** Build personalized movement routines and track exercise completion.
- **Progress Tracking:** Visualize practice history, consistency, and progress toward weekly goals.
- **Behavioral Design:** Reduce friction through daily rituals, interactive feedback, and completion celebrations.
- **Cross-Platform Experience:** Access a shared movement practice across web and mobile applications.
- **AI Integration:** Add and organize exercises, schedule routines, and track exercise completion through an AI assistant using MCP.

## Technology Stack

| Layer | Technologies |
|---|---|
| Web | Next.js, React, TypeScript, shadcn/ui, Tailwind CSS |
| Mobile | React Native, TypeScript |
| Backend | NestJS, REST API, Prisma ORM |
| Database | PostgreSQL, Supabase |
| Infrastructure | Render, Supabase |
| Testing | Automated tests, API end-to-end tests |

## Architecture & Engineering Decisions

MoveKeep uses a monorepo architecture with dedicated web, mobile, and backend applications.

- **Shared Backend:** A centralized NestJS API supports consistent business logic and data across platforms.
- **Relational Data Model:** PostgreSQL and Prisma manage exercises, collections, routines, and practice history.
- **Data Integrity:** Transactional updates support reliable bulk exercise management.
- **Deployment Simplicity:** Static web delivery and managed backend infrastructure minimize operational overhead.
- **Test Isolation:** Automated database tests use isolated PostgreSQL instances to protect production data.

## Product Design Decisions

MoveKeep prioritizes exercise completion and consistency over performance metrics.

The app draws on principles from behavioral science and habit formation to reduce the friction of daily exercise. This includes simple daily routines, visual progress tracking, interactive feedback, and completion celebrations.

Users can organize exercises into collections, assign priorities, and build routines around their individual needs.

## MCP Integration

The NestJS API includes an MCP server at `/mcp` (official TypeScript MCP SDK, Streamable HTTP). An AI assistant such as Claude can use it to search and create exercises, attach video links, add exercises to collections, schedule practice, log completions, and read practice history and analytics.

This is how exercises found on social media get into the library: give the assistant an Instagram or TikTok post's link and what it shows, and it creates the exercise with its instructions and source link. Creating an exercise reuses an existing one with the same name rather than adding a duplicate.

- **Implemented:** bearer-token access for up to four accounts, each configured on the server by the operator. The server does not fetch links itself; the assistant reads the post and sends structured data. In the app, YouTube and Vimeo links play inline; other links, including Instagram and TikTok, open in the in-app browser.
- **Not implemented:** self-service connection through OAuth. Accounts are set up by hand, so clients that require OAuth, such as ChatGPT's custom connectors, cannot connect.

## AI-Assisted Development

MoveKeep is built with AI coding agents. The agents generated the implementation code under my direction; I did not write it by hand.

I directed development using the architectural patterns and technologies I work with professionally, particularly React, NestJS, and PostgreSQL. My contributions were the product requirements, architectural decisions, technical direction, testing, troubleshooting, and UX iteration.

I set up the infrastructure, developer tooling, and deployment myself, including Supabase, Render, the MCP configuration, local development, and App Store Connect.

## Project Status

MoveKeep is an actively developed personal project, not a commercial product. The iOS app is available through TestFlight to a small group of friends. Current development focuses on refining the exercise collection system, improving cross-platform consistency, and enhancing the daily practice experience.

## Local Development

Requires Node.js 24 (`nvm use`).

### Default: shared production backend

By default, the local web app uses the deployed Render API and the production Supabase project. There is no separate development database.

```bash
npm install
cp apps/web/.env.example apps/web/.env.local
npm run dev
```

Configure the Supabase project URL and publishable key in `.env.local` before starting the application.

Visit [http://localhost:3000](http://localhost:3000).

This needs no local API or Docker, and frontend work runs against real data. The tradeoff is that anything you create, edit, or delete locally changes the same data as the deployed apps.

### Isolated: local API and database

To keep data local, run the API against the Docker Compose PostgreSQL database (port 5433):

```bash
npm run db:up
cp apps/api/.env.example apps/api/.env
npm run db:local-setup -w apps/api   # once: local auth stub, migrations, grants, seed data
npm run dev:local                    # API on :3001 and web on :3000
```

Set `NEXT_PUBLIC_API_URL=http://localhost:3001` in `apps/web/.env.local` so the web app uses the local API. Sign-in still goes through Supabase Auth; exercise and practice data stay in the local database. Schema changes (`npm run db:migrate`) should be made here.

Automated database tests must not run against production.

## Common Commands

| Command | Purpose |
|---|---|
| `npm run check` | Format check, lint, typecheck, tests, production builds |
| `npm run test:e2e` | API end-to-end tests |
| `npm run db:migrate -- --name <change>` | Create and apply a Prisma migration |
| `npm run db:down` | Stop the local database |
