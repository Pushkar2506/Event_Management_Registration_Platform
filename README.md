# Event Management & Registration Platform

A full-stack hiring assignment for organizations to create events, publish custom landing pages, and manage free participant registrations. The current milestone includes the app scaffold, database connection, and the initial organization migration.

## Stack

- **React with Vite and Tailwind CSS** for the organizer and public interfaces.
- **Node.js and Express** for the API.
- **Neon PostgreSQL** for relational data and transactional capacity checks. The API uses `pg` and the project uses versioned migrations with `node-pg-migrate`.

## Local setup

Use Node.js 22.13+ on the 22.x release line, or Node.js 24+, with npm. On Windows, use `npm.cmd` if PowerShell blocks `npm.ps1`.

```powershell
npm ci
Copy-Item server/.env.example server/.env
```

Open your development project in the Neon Console, choose **Connect**, and copy the PostgreSQL connection string into `DATABASE_URL` in `server/.env`. Use a direct connection for `DATABASE_MIGRATION_URL` if the app uses a pooled URL. A single direct connection string in `DATABASE_URL` works for local setup. Keep the TLS options from Neon and leave the real `.env` files out of Git.

```powershell
npm run db:migrate
npm run dev
```

Open [the React app](http://localhost:5173). Vite proxies `/api` to Express on port 3000. If you change `PORT` in `server/.env`, copy `client/.env.example` to `client/.env` and set `API_PORT` to the same port.

- `GET /api/health/live` checks that Express is running.
- `GET /api/health` queries PostgreSQL and returns HTTP 200 when connected or HTTP 503 when the database connection is missing or unavailable.
- `npm run lint` checks the frontend and backend.
- `npm run build` writes the frontend build to `client/dist/`.

## Database migrations

`npm run db:migrate` applies pending migrations from `server/migrations/` and records each applied version in `schema_migrations`. The initial migration creates the `organizations` table with a case-insensitive unique email index. Authentication, sessions, and event features will be added in subsequent milestones.
