# Techskool Chat

A full-stack chat app built with **Next.js (App Router)**, **NextAuth**, and **Neon PostgreSQL**. Emerald green and gold theme, global room, direct messages, signup/login/logout, and an admin console. Designed for deployment on Vercel.

## Features

- **Authentication with NextAuth** — credentials provider, bcrypt password hashing, JWT sessions, `NEXTAUTH_SECRET`-signed cookies
- Signup, login, logout; protected pages and API routes
- Global chat room plus private one-to-one direct messages
- Live updates via polling every 2.5 seconds
- Admin-only console at `/admin` with:
  - platform statistics
  - user management (disable / enable accounts)
  - message moderation (soft delete)
  - audit log of admin actions
  - a viewer for every table in the Neon `public` schema, with paginated rows and sensitive columns redacted

There is no built-in default password. The admin account is created from the `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `ADMIN_DISPLAY_NAME` values in your environment when you run `npm run db:seed`.

## Local setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env` and fill in:
   - `DATABASE_URL` — your Neon connection string
   - `NEXTAUTH_SECRET` — a long random string
   - `NEXTAUTH_URL=http://localhost:3000`
   - `ADMIN_EMAIL`, `ADMIN_PASSWORD` (at least 8 characters), `ADMIN_DISPLAY_NAME`

3. Apply the schema and seed the admin account:

   ```bash
   npm run db:setup
   ```

4. Start the dev server:

   ```bash
   npm run dev
   ```

   Open <http://localhost:3000>.

## Deploying to Vercel

1. Import the GitHub repository into Vercel. Framework preset: **Next.js**.
2. Add these environment variables in the Vercel project settings:
   - `DATABASE_URL`
   - `NEXTAUTH_SECRET` (a fresh long random string)
   - `NEXTAUTH_URL` (your Vercel URL, e.g. `https://techskoolweb.vercel.app`)
   - `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_DISPLAY_NAME` (only needed when running the seed script)
3. Run `npm run db:migrate` and `npm run db:seed` once (locally with the same `DATABASE_URL`, or via a one-off script) to prepare the database.
4. Deploy. Vercel runs `npm run build` automatically.

## Database tables

| Table | Purpose |
| --- | --- |
| `users` | Accounts, roles and status |
| `conversations` | Canonical pairs of users for DMs |
| `messages` | Global and direct messages with soft-delete support |
| `sessions` | Legacy session table from the previous Express version (unused by NextAuth) |
| `audit_log` | Admin action history |

## Scripts

- `npm run dev` — development server
- `npm run build` — production build
- `npm start` — production server
- `npm run db:migrate` — apply `db/schema.sql` to Neon
- `npm run db:seed` — create/update the admin account
- `npm run db:setup` — migrate then seed

## Security notes

- Secrets live only in `.env` locally and Vercel environment variables; `.env` is git-ignored.
- Passwords are bcrypt hashes; NextAuth JWT cookies are httpOnly and signed.
- Admin endpoints are protected server-side.
- Rotate any database credential that has been shared publicly.
