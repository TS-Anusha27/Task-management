# Cadence — Full-Stack Task Management Application

Cadence is a single-deployment full-stack Task Management & Productivity application built with **React, TypeScript, Tailwind CSS, Vite, Prisma ORM (PostgreSQL), JWT Authentication, and Vercel Serverless Functions**.

Everything—frontend SPA and `/api/*` backend—lives in one repository and deploys to **one Vercel project** and **one URL**.

---

## Project Structure

```text
.
├── api/                         # Vercel Serverless Functions (/api/*)
│   ├── health.ts                # GET /api/health
│   ├── auth/
│   │   ├── login.ts             # POST /api/auth/login
│   │   ├── register.ts          # POST /api/auth/register
│   │   └── profile.ts           # GET, PATCH /api/auth/profile
│   └── tasks/
│       ├── index.ts             # GET, POST /api/tasks
│       ├── stats.ts             # GET /api/tasks/stats
│       ├── [id].ts              # GET, PUT, PATCH, DELETE /api/tasks/:id
│       └── [id]/
│           └── status.ts        # PATCH /api/tasks/:id/status
├── server/                      # Shared backend handlers & local Express dev server
│   ├── app.ts                   # Express app factory (local dev & integration tests)
│   ├── dev.ts                   # Local dev server (http://localhost:4000)
│   ├── config/env.ts
│   ├── handlers/                # Shared auth, health, and task handlers
│   ├── lib/                     # Prisma singleton, JWT auth, HTTP/error adapter
│   └── utils/taskSerializer.ts
├── src/                         # Frontend React + TypeScript + Tailwind CSS
│   ├── App.tsx
│   ├── main.tsx
│   ├── context/                 # AuthContext, TasksContext (auto-sync), TaskUiContext, ThemeContext
│   ├── lib/                     # Same-origin /api/* client & date/badge formatters
│   ├── components/              # Layout, TaskFormModal, TaskDetailDrawer, CommandSearch, UI badges
│   └── pages/                   # Dashboard, Tasks, Kanban, Calendar, Profile, Login, Register
├── prisma/
│   ├── schema.prisma            # PostgreSQL schema (User & Task)
│   ├── schema.sqlite.prisma     # Local SQLite fallback schema for offline local dev
│   ├── migrations/              # PostgreSQL Prisma migrations
│   ├── seed.ts                  # Demo user & sample tasks seeder
│   └── migrate-sqlite-to-pg.ts  # Migrates existing local dev.db data to PostgreSQL
├── tests/
│   └── api.test.ts              # Integration tests for Express app & Vercel handlers
├── index.html
├── vite.config.ts
├── vercel.json                  # Single-project Vercel build, functions & SPA rewrites
├── package.json
└── .env.example
```

---

## Environment Variables

Copy `.env.example` to `.env` for local development, and configure the same variables in **Vercel Project Settings -> Environment Variables**:

| Variable | Required | Description |
| :--- | :--- | :--- |
| `DATABASE_URL` | Yes | PostgreSQL connection string (Neon, Supabase, or Vercel Postgres) |
| `JWT_SECRET` | Yes | Long random secret key used to sign/verify JWT bearer tokens |
| `JWT_EXPIRES_IN` | Optional | Token lifetime (default: `7d`) |
| `PORT` | Local only | Local Express dev API port (default: `4000`, proxied by Vite) |

---

## Database Setup & Migration (PostgreSQL)

1. Provision a hosted PostgreSQL database (for example **Neon**, **Supabase**, or **Vercel Postgres**) and copy its connection string into `.env`:
   ```env
   DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/cadence?sslmode=require"
   JWT_SECRET="your-64-character-random-secret"
   ```
2. Generate Prisma Client and apply migrations:
   ```bash
   npx prisma generate
   npx prisma migrate deploy
   ```
3. *(Optional)* Seed the demo account (`alex@cadence.app` / `DemoPass123!`):
   ```bash
   npm run seed
   ```
4. *(Optional — Preserve Existing Local SQLite Data)* If you previously created users/tasks in `prisma/dev.db`, copy them into your hosted PostgreSQL database without losing records:
   ```bash
   npm run db:migrate-sqlite
   ```

---

## Local Development

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Start both local API (`:4000`) and Vite frontend (`:5173`):**
   ```bash
   npm run dev
   ```
   - Open `http://localhost:5173`.
   - Frontend calls same-origin `/api/*`, which Vite proxies to `http://localhost:4000`.
3. **Run type-checking, build, and tests:**
   ```bash
   npm run typecheck
   npm run build
   npm test
   ```

---

## Single-Project Vercel Deployment

1. Push this repository to GitHub.
2. In **Vercel**, click **Add New -> Project** and import your GitHub repository (if you had two old Vercel projects for frontend and backend, remove or pause them).
3. Use these **Project Settings** (already matched by `vercel.json`):
   - **Root Directory:** `.` (repository root)
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run vercel-build`
   - **Output Directory:** `dist`
4. Add `DATABASE_URL` and `JWT_SECRET` in **Settings -> Environment Variables** for Production (and Preview if desired).
5. Click **Deploy**. Your frontend and all `/api/*` serverless routes are now live under one URL (e.g. `https://your-cadence-app.vercel.app`).

---

## Serverless Live Sync Architecture

Persistent WebSockets/Socket.IO servers are incompatible with Vercel Serverless Functions. Cadence uses **database-backed auto-sync** in `src/context/TasksContext.tsx`:
- Immediate local + server state synchronization on every task mutation.
- Automatic background refresh every **15 seconds** while the browser tab is active.
- Instant refresh whenever the tab regains focus (`focus` / `visibilitychange`) or network connectivity returns (`online`).
