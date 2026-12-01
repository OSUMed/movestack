# MoveKeep

MoveKeep is a cross-platform movement and exercise tracker designed to help users build strong, resilient, and physically capable bodies through curated exercise collections, personalized routines, and habit formation.

## Product Demo

- [Getting Started](https://wujaixtozyjfthofmrbu.supabase.co/storage/v1/object/public/tutorials/movekeep-getting-started-v3.mp4) — Quick guide on the workflow the app was built around.
- [Quick Tour](https://wujaixtozyjfthofmrbu.supabase.co/storage/v1/object/public/tutorials/movestack-quick-tour.mp4) — An overview of the application and its core features.

## Motivation

Traditional fitness applications primarily focus on workout performance, strength progression, and calorie expenditure. MoveKeep focuses on a complementary problem: helping users consistently practice the movements and exercises that build physical capability over time.

The product draws on principles from behavioral science, exercise physiology, and habit formation to make daily movement engaging, intentional, and sustainable.

## Core Features

- **Exercise Library:** Organize and manage exercises with customizable priorities and collections.
- **Daily Practice:** Build personalized movement routines and track exercise completion.
- **Progress Tracking:** Visualize practice history, consistency, and progress toward weekly goals.
- **Behavioral Design:** Reduce friction through daily rituals, interactive feedback, and completion celebrations.
- **Cross-Platform Experience:** Access a shared movement practice across web and mobile applications.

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

MoveKeep prioritizes consistency over exhaustive fitness metrics. Rather than expanding into a comprehensive fitness platform, the product focuses on reducing the friction between knowing which exercises to perform and consistently performing them.

The experience emphasizes minimal interfaces, intentional daily routines, meaningful progress visualization, and positive reinforcement.

## Project Status

MoveKeep is an actively developed personal project with web and mobile applications. Current development focuses on refining the exercise collection system, improving cross-platform consistency, and enhancing the daily practice experience.

## Local Development

Requires Node.js 24 (`nvm use`).

Local and deployed frontends currently use the same Render API and Supabase project.

```bash
npm install
cp apps/web/.env.example apps/web/.env.local
npm run dev
```

Configure the Supabase project URL and publishable key in `.env.local` before starting the application.

Visit [http://localhost:3000](http://localhost:3000).

No local API or Docker is required for the default development workflow. Local changes affect the same data as the deployed application.

For isolated local API and database development, use:

```bash
npm run dev:local
```

Automated database tests must not run against production.

## Common Commands

| Command | Purpose |
|---|---|
| `npm run check` | Format check, lint, typecheck, tests, production builds |
| `npm run test:e2e` | API end-to-end tests |
| `npm run db:migrate -- --name <change>` | Create and apply a Prisma migration |
| `npm run db:down` | Stop the local database |
