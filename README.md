# Event Management & Registration Platform

A full-stack hiring assignment for organizations to create events, publish custom landing pages, and manage free participant registrations. The current milestone includes organization accounts and private event drafts.

## Stack

- **React with Vite and Tailwind CSS** for the organizer and public interfaces.
- **Node.js and Express** for the API.
- **Neon PostgreSQL** for relational data and transactional capacity checks. The API uses `pg` and the project uses versioned migrations with `node-pg-migrate`.

## Local setup

Use Node.js 22.13+ on the 22.x release line, or Node.js 24+, with npm. On Windows, use `npm.cmd` if PowerShell blocks `npm.ps1`.

```powershell
npm ci
if (-not (Test-Path server/.env)) { Copy-Item server/.env.example server/.env }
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

## Organization accounts

Open `/signup` to create an organization, or `/login` to sign in. Signup opens the protected dashboard immediately. Its **Connection status** link opens `/status`.

- Use a password of 12 to 128 characters. Passwords are salted and hashed with scrypt.
- An optional organization logo can be a JPG, PNG, or WebP up to 2 MB. The API checks the image, converts it to a thumbnail, and stores it in PostgreSQL.
- Sessions last seven days. The browser holds an HTTP-only cookie, and PostgreSQL holds the token hash. Signing out revokes the current session. The Express API derives the signed-in organization from that session.
- For an HTTPS deployment behind a reverse proxy, set `NODE_ENV=production` and `APP_ORIGIN` to the public app origin. The frontend and API use the same public origin.

### Verify the account flow

1. Create an account and refresh the dashboard. Confirm the organization profile and logo are still visible.
2. Open `/dashboard` in a private window. It should redirect to `/login`, and `GET /api/auth/me` should return HTTP 401 without a session.
3. Sign out, then try signing in with an incorrect password. The app should show an error. Sign in with the correct password to regain access.
4. Try creating another account with the same email in different capitalization. The signup form should show an email conflict.

## Database migrations

`npm run db:migrate` applies pending migrations from `server/migrations/` and records each applied version in `schema_migrations`. The initial migration creates the `organizations` table with a case-insensitive unique email index. The account migration adds logo storage and the `organization_sessions` table. The event migration adds the organization-owned `events` table and a unique event slug.

## Event drafts

Sign in and select **Create event** on the dashboard. Enter the event details, choose a schedule and location, then add the organizer contact information and optional images. **Save draft** returns to the dashboard, where **Edit draft** opens the saved event. The URL slug is reserved when the draft is created and stays the same after renaming.

- Events use a single calendar date and an explicit time zone. Start and end times are entered in that zone, and the end must be later on the same day.
- An in-person event requires a venue. An online event requires an HTTP or HTTPS meeting URL.
- Banner and logo uploads accept JPG, PNG, or WebP up to 2 MB per image. The API stores resized WebP images and allows only the owning organization to retrieve them.
- The draft API exposes `GET /api/events`, `POST /api/events`, `GET /api/events/:id`, and `PUT /api/events/:id`. Send draft writes as multipart form data. Leaving an image out of an update keeps the saved copy.
