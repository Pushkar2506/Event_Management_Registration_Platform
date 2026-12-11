# EventFlow — Event Management & Registration Platform

A full-stack multi-tenant web application where organizations sign up, create events, build custom landing pages and dynamic registration forms without code, configure free ticket tiers with capacity limits, publish public `/event/:slug` pages, and manage participant registrations with CSV export.

---

## Tech Stack & Architecture Choices

| Layer | Choice | Why |
| --- | --- | --- |
| **Frontend** | React 19, Vite, React Router, Tailwind CSS v4 | Fast SPA development, clean component composition for split-screen no-code builders, and responsive utility + custom CSS styling across mobile, tablet, and desktop. |
| **Backend** | Node.js, Express 5, Multer, Sharp, Nodemailer | Lightweight REST API with strict HTTP-only cookie session middleware, multipart image normalization to WebP (`sharp`), and SMTP email delivery (`nodemailer`). |
| **Database** | PostgreSQL (Neon) + `pg` + `node-pg-migrate` | **Relational integrity & atomic concurrency**: Events, landing pages, form fields, ticket categories, and registrations form a strict tenant-owned hierarchy (`organization_id`). PostgreSQL transactions with `SELECT ... FOR UPDATE` row locks guarantee that concurrent public registrations never overbook ticket categories or overall event capacity. |

---

## Local Setup

Use **Node.js 22.13+** (or **Node.js 24+**) with npm. On Windows PowerShell, use `npm.cmd` if `npm.ps1` execution is restricted.

1. **Install dependencies**
   ```powershell
   npm ci
   ```

2. **Configure environment variables**
   ```powershell
   Copy-Item server/.env.example server/.env
   ```
   - Set `DATABASE_URL` in `server/.env` to your PostgreSQL (e.g., Neon) connection string. Set `DATABASE_MIGRATION_URL` if using a pooled URL for runtime.
   - *(Optional)* Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, and `SMTP_FROM` in `server/.env` to send live confirmation emails. When omitted, confirmation emails log safely to the server console without blocking registrations.
   - *(Optional)* If you change `PORT` in `server/.env` from `3000`, copy `client/.env.example` to `client/.env` and set `API_PORT` to match.

3. **Run database migrations & seed demo data**
   ```powershell
   npm run db:migrate
   npm run db:seed
   ```

4. **Start the development servers**
   ```powershell
   npm run dev
   ```
   - Frontend: `http://localhost:5173` (or next available Vite port; proxies `/api` to Express on port `3000`).
   - Backend API: `http://127.0.0.1:3000` (`GET /api/health/live`, `GET /api/health`).

5. **Lint, test & production build**
   ```powershell
   npm run lint
   npm test
   npm run build
   ```

## Deploy to Render, Vercel, and Neon

1. **Deploy the API on Render.** Create a Node Web Service from the GitHub repository on branch `main`. Leave the root directory blank. Set the build command to `npm ci --include=dev`, the start command to `npm start --workspace server`, and the health check path to `/api/health/live`. The server uses Render's assigned port and binds to all interfaces automatically on Render.
2. **Set Render environment variables.** Use the pooled Neon connection string for `DATABASE_URL`. Keep a direct connection string for running migrations against the same database. For a fresh database, run `npm run db:migrate` before testing the deployment and optionally run `npm run db:seed` for the reviewer fixture. Enable the hosted admin panel with `ADMIN_EMAIL`, a custom `ADMIN_PASSWORD` of at least 12 characters, and a separate random `ADMIN_SESSION_SECRET` of at least 32 characters. Share hosted admin credentials privately. [Render environment variables](https://render.com/docs/configure-environment-variables)
3. **Deploy the frontend on Vercel.** Import the same repository using its root directory. In the Vercel production environment, set `RENDER_API_URL` to the backend origin, for example `https://your-backend.onrender.com`. The [Vercel configuration](vercel.mjs) builds the React workspace into `client/dist`, proxies browser requests under `/api` to Render, and serves the React app for direct page links. [Vercel programmatic configuration](https://vercel.com/docs/project-configuration/vercel-ts)
4. **Set the frontend origin on Render.** Set `APP_ORIGIN` to the canonical production Vercel URL, for example `https://your-frontend.vercel.app`, with no trailing slash. Redeploy the API and open that Vercel URL when testing account actions. Keep any Neon, SMTP, and admin secrets in Render.
5. **Configure confirmation email.** For a Mailtrap sandbox on Render Free, use your sandbox's `SMTP_HOST`, `SMTP_USER`, and `SMTP_PASS`, with `SMTP_PORT=2525`, `SMTP_SECURE=false`, and a valid `SMTP_FROM` address. [Render SMTP port rules](https://render.com/articles/can-i-send-email-over-smtp-from-render) · [Mailtrap Sandbox SMTP](https://docs.mailtrap.io/email-sandbox/setup/sandbox-smtp-integration)
6. **Verify the live flow.** Check `/api/health` on both hosts. Sign in on Vercel and refresh `/dashboard`. In a signed-out browser, open a published event URL directly, register, and confirm the registration appears in the organizer export and the message arrives in Mailtrap.

---

## Test Credentials

Running `npm run db:seed` creates an idempotent demo organizer account and a published sample event:

- **Demo Organizer Email**: `demo@eventflow.test`
- **Demo Organizer Password**: `DemoOrganizer2026!`
- **Sample Public Event**: `/event/techfest-2027`

Platform Admin login (`/admin`, configurable via `server/.env`):
- **Admin Email**: `admin@eventflow.test`
- **Admin Password**: `AdminPlatform2026!`

You can also create a new organization anytime at `/signup`.

---

## Database Schema & ER Diagram

```mermaid
erDiagram
  ORGANIZATIONS ||--o{ ORGANIZATION_SESSIONS : "has sessions"
  ORGANIZATIONS ||--o{ EVENTS : "owns"
  EVENTS ||--o| LANDING_PAGES : "customizes"
  EVENTS ||--o{ FORM_FIELDS : "defines schema"
  EVENTS ||--o{ TICKET_CATEGORIES : "offers tiers"
  EVENTS ||--o{ REGISTRATIONS : "collects"
  TICKET_CATEGORIES ||--o{ REGISTRATIONS : "assigns"

  ORGANIZATIONS {
    uuid id PK
    text name
    text email
    text phone
    text password_hash
    bytea logo_image
    text description
    timestamptz created_at
  }

  ORGANIZATION_SESSIONS {
    bytea token_hash PK
    uuid organization_id FK
    timestamptz expires_at
  }

  EVENTS {
    uuid id PK
    uuid organization_id FK
    text title
    text slug
    text description
    text category
    date event_date
    time start_time
    time end_time
    text time_zone
    text mode
    text venue
    text meeting_url
    text status
    timestamptz registration_start
    timestamptz registration_end
    int max_registrations
  }

  LANDING_PAGES {
    uuid id PK
    uuid event_id FK
    text template_id
    jsonb theme_config
    text headline
    text subheadline
    text description
    jsonb highlights
    jsonb sections
    bytea custom_banner_image
  }

  FORM_FIELDS {
    uuid id PK
    uuid event_id FK
    text label
    text field_key
    text type
    boolean required
    jsonb options
    int sort_order
  }

  TICKET_CATEGORIES {
    uuid id PK
    uuid event_id FK
    text name
    int quantity
    int sort_order
  }

  REGISTRATIONS {
    uuid id PK
    text registration_code
    uuid event_id FK
    uuid ticket_category_id FK
    text ticket_category_name
    text participant_name
    text participant_email
    text participant_phone
    jsonb responses
    timestamptz created_at
  }
```

---

## Features Completed vs. Skipped

### Completed (Core Modules 1–9, UI/UX Module 11 & Bonus Features)
- **Module 1 — Organization Registration & Auth**: Signup with optional logo upload, login, logout, salted password hashing, HTTP-only cookie sessions, and strict server-side `organization_id` tenant isolation.
- **Module 2 — Organization Dashboard**: Dark SaaS sidebar + topbar, KPI summary cards (total events, active events, total registrations), upcoming vs. past event splits, recent registrations feed, and quick actions.
- **Module 3 — Event Creation & Media Upload**: 3-step event creation/editing flow, custom URL slug editor with live availability check, banner/logo WebP uploads, multiple event gallery photos, and promotional video link.
- **Module 4 — Landing Page Builder**: Split-screen no-code editor + live preview + full-page preview modal; 2 responsive templates (`Editorial Classic` & `Modern Split`); all 7 sections with add/remove/toggle, Up/Down & drag-and-drop reordering, highlights, custom hero banner, color presets/pickers, and font pairings.
- **Module 5 — Dynamic Registration Form Builder**: 11 quick-add presets, custom fields, all 9 core field types + file upload field, custom options editor, custom validation rules (`minLength`/`maxLength`, `min`/`max`), mandatory/optional toggle, reordering, and shared client + server validation.
- **Module 6 — Ticket Categories & Capacity**: Multiple free ticket tiers, per-tier quantities, overall max registration cap, registration open/close window, and live remaining seat display.
- **Module 7 — Publishing & Public Link**: Unauthenticated `/event/:slug` route with clear Draft/Not Found, Published, Closed, Sold Out, Ended, and Cancelled states, plus organizer Publish/Unpublish/Close controls.
- **Module 8 — Participant Registration & Confirmation Email**: Atomic `FOR UPDATE` transaction preventing overbooking, unique `REG-YYYY-XXXXX` IDs, reloadable confirmation page (`/event/:slug/confirmation/:code`) with downloadable QR code ticket, and Nodemailer confirmation emails with inline QR code.
- **Module 9 — Event Management Dashboard & CSV Export**: Per-event stats, per-tier seat breakdown, registrations-over-time chart, participant search (name/email/phone/ID), ticket & date filters, participant detail modal, RFC-4180 CSV export including dynamic form columns, and event lifecycle actions (edit, cancel, delete).
- **Module 10 (Bonus) — Platform Admin Panel**: Separate `/admin` login, platform-wide stats, activate/deactivate organizations, and take down/restore events.
- **Module 11 & Automated Tests**: Responsive mobile/tablet/desktop layouts, branded session loader, consistent loading/empty/error states, and `node --test` unit/schema test suite (`npm test`).

### Skipped
- None of the Core or Bonus modules were skipped; live cloud deployment & demo video recording are handled separately.

---

## Assumptions Made
1. **Password Hashing & Policy**: Uses Node's built-in `crypto.scrypt` with per-password random salts and timing-safe comparison (instead of `bcryptjs`), enforcing a password length of **12 to 128 characters** for stronger security.
2. **Free-Only Registrations**: All ticket categories represent free passes; no payment gateway integration is required.
3. **Single-Day Event Schedule**: Each event uses a single calendar date (`event_date`) with `start_time < end_time` in an explicit IANA `time_zone`.
4. **Media Storage**: Uploaded organization logos, event banners/logos, and custom landing-page banners are validated, resized to WebP via `sharp`, and stored as `bytea` in PostgreSQL to avoid external storage dependencies.
5. **Email Delivery**: When SMTP credentials are not configured in `server/.env`, registration still succeeds and logs a confirmation preview to the API console.
