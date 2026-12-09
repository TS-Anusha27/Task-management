# Cadence — Full-Stack Task Management Application

Cadence is a modern, full-stack Task Management & Productivity web application built with **React, TypeScript, Tailwind CSS, Express.js, Prisma ORM (SQLite), JWT Authentication, and Socket.IO**.

## Features

- **Secure Authentication & Authorization**:
  - User registration and login with `bcryptjs` password hashing and JWT bearer tokens.
  - Protected dashboard routes and strict backend ownership checks (`403 Forbidden` on cross-user task access).
  - Profile management (update display name & password).
- **Dynamic Dashboard**:
  - Personalized greeting, real-time KPI cards (Total, Completed, Pending, Overdue), 7-day task velocity chart, completion progress gauge, priority breakdown, upcoming deadlines, and recent activity.
  - All metrics are computed directly from SQLite records via Prisma.
- **Complete Task CRUD**:
  - Create, inspect, edit, and delete tasks (with confirmation dialog) including title, description, category/project, priority (`LOW`, `MEDIUM`, `HIGH`), status (`TODO`, `IN_PROGRESS`, `COMPLETED`), optional start date, due date, and tags.
  - List view & Card view, instant search, multi-filter (status, priority, category, overdue), and sorting (due date, created date, priority).
- **Interactive Kanban Board**:
  - Drag-and-drop columns (`To Do`, `In Progress`, `Completed`) powered by `@dnd-kit/core`, plus quick status selectors for mobile/keyboard accessibility.
- **Calendar Overview & Deadline Reminders**:
  - Monthly calendar grid showing tasks on due dates with an interactive day agenda and top-bar 48h/overdue deadline notifications.
- **Real-Time Updates**:
  - Authenticated Socket.IO rooms (`user:<id>`) broadcast `task:created`, `task:updated`, `task:status_changed`, and `task:deleted` events live, with automatic polling fallback if the socket disconnects.
- **Light & Dark Mode + Responsive UI**:
  - Deep navy sidebar & slate/lavender accents with seamless light/dark switching and mobile drawer navigation.

---

## Project Structure

```text
.
├── package.json                 # Root workspace scripts (dev, build, seed, test)
├── README.md
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── prisma/
│   │   ├── schema.prisma        # SQLite User & Task models
│   │   └── seed.ts              # Demo account & sample tasks seeder
│   ├── src/
│   │   ├── app.ts               # Express app factory
│   │   ├── index.ts             # HTTP + Socket.IO server entrypoint
│   │   ├── config/env.ts
│   │   ├── lib/prisma.ts
│   │   ├── lib/socket.ts        # Authenticated Socket.IO room manager
│   │   ├── middleware/
│   │   │   ├── auth.ts          # JWT verification middleware
│   │   │   └── errorHandler.ts
│   │   ├── routes/
│   │   │   ├── auth.ts          # Register, login, profile endpoints
│   │   │   └── tasks.ts         # Task CRUD, status, and stats endpoints
│   │   └── utils/taskSerializer.ts
│   └── tests/
│       └── api.test.ts          # Integration tests (auth, CRUD, isolation, stats)
└── frontend/
    ├── .env.example
    ├── package.json
    ├── vite.config.ts
    └── src/
        ├── App.tsx
        ├── context/             # AuthContext, TasksContext, TaskUiContext, ThemeContext
        ├── lib/                 # REST API client, Socket.IO client, formatters
        ├── components/          # Layout, TaskFormModal, TaskDetailDrawer, CommandSearch, UI badges
        └── pages/               # Dashboard, Tasks, Kanban, Calendar, Profile, Login, Register
```

---

## Prerequisites

- **Node.js** `>= 20` (tested on `v24.13.1`)
- **npm** `>= 10`

---

## Local Setup & Installation

1. **Configure environment variables:**
   Copy the example files if you wish to customize ports or secrets (pre-configured defaults are ready for local dev):
   ```bash
   cp backend/.env.example backend/.env
   cp frontend/.env.example frontend/.env
   ```

2. **Install dependencies:**
   ```bash
   npm install
   npm --prefix backend install
   npm --prefix frontend install
   ```

3. **Initialize the SQLite database & Prisma client:**
   ```bash
   npm run prisma:generate
   npm run prisma:migrate
   ```

4. **Seed optional demo data (recommended for instant exploration):**
   ```bash
   npm run seed
   ```

   **Demo Account Credentials:**
   - **Email:** `alex@cadence.app`
   - **Password:** `DemoPass123!`

5. **Run both backend and frontend in development mode:**
   ```bash
   npm run dev
   ```
   - Frontend: `http://localhost:5173`
   - Backend API & Socket.IO: `http://localhost:4000`

---

## Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start backend (`:4000`) and frontend (`:5173`) concurrently |
| `npm run build` | Type-check and compile both backend and frontend |
| `npm run prisma:generate` | Generate Prisma Client |
| `npm run prisma:migrate` | Push Prisma schema to SQLite (`backend/prisma/dev.db`) |
| `npm run seed` | Seed the demo user and sample tasks |
| `npm test` | Run backend API integration tests |

---

## REST API Endpoints

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | API health check |
| `POST` | `/api/auth/register` | Public | Register a new user |
| `POST` | `/api/auth/login` | Public | Authenticate user and issue JWT |
| `GET` | `/api/auth/profile` | Bearer | Get authenticated user profile |
| `PATCH` | `/api/auth/profile` | Bearer | Update display name or password |
| `GET` | `/api/tasks` | Bearer | List user tasks (filter, search, sort) |
| `GET` | `/api/tasks/stats` | Bearer | Compute live dashboard statistics |
| `GET` | `/api/tasks/:id` | Bearer | Get single owned task |
| `POST` | `/api/tasks` | Bearer | Create a new task |
| `PUT` / `PATCH` | `/api/tasks/:id` | Bearer | Update an owned task |
| `PATCH` | `/api/tasks/:id/status` | Bearer | Update task status & board position |
| `DELETE` | `/api/tasks/:id` | Bearer | Delete an owned task |

---

## Real-Time Updates Architecture

- When authenticated, the frontend opens a Socket.IO connection to the backend passing the JWT in `auth.token`.
- The backend verifies the JWT and places the socket into a user-scoped room (`user:<userId>`).
- Any task mutation emits `task:created`, `task:updated`, `task:status_changed`, or `task:deleted` exclusively to that user's room.
- **Fallback:** If a WebSocket connection cannot be established or temporarily drops, the client automatically switches to a `Sync` polling fallback every 20 seconds and updates state immediately from REST responses.

