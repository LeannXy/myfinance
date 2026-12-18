# OTW

OTW (Optimalisasi Tunai & Wawasan) is a responsive personal-finance application built with Next.js App Router, TypeScript, Tailwind CSS, PostgreSQL, Prisma, and Better Auth.

## Current implementation

- Registration uses email/password and requires a six-digit email OTP before login.
- OTPs are sent using SMTP and stored as keyed HMAC digests. They expire after 10 minutes and allow up to five verification attempts.
- Better Auth manages password hashing and server-side sessions. Authenticated users receive a personal workspace with the `OWNER` role.
- Dashboard routes require an active session. Admin routes and APIs additionally verify the `PLATFORM_ADMIN` role on the server.
- User profile/preferences, account deactivation, platform settings, and account restoration are persisted in PostgreSQL. Account deactivation is a soft delete; it also deactivates the personal workspace and ends active sessions. A platform admin can restore the account and workspace. There is no automatic permanent purge.
- Admin controls enforce OTP for platform admins, a 15-minute idle timeout, failed-login email alerts after three failures within 15 minutes, and maintenance mode. These controls are off by default.
- Income and expense entries can be created, listed, edited, and viewed in detail in the user's personal workspace. Transactions accept optional JPEG, PNG, or WebP proof images up to 5 MB and can be exported as monthly Excel workbooks. Amounts are stored as PostgreSQL decimals and included in account export. Shared cash remains a UI prototype and is not persisted. Notification preferences are saved, but reminder, shared-activity, and weekly-summary emails are not sent yet.
- Built-in categories are shared by the income and expense forms. Custom categories are persisted per personal workspace, can be renamed or removed when unused, and are included in account export.

## User and administrator settings

The user settings page supports profile/preferences, email change confirmation, password change, email OTP two-factor authentication, data export, and reversible account deactivation. Preference toggles are stored as settings only; they do not imply that notification emails are being delivered.

Admin settings are protected in both the App Router layout and the corresponding API handlers. To bootstrap the first platform administrator, register and verify the intended account, then run this statement in pgAdmin's Query Tool after replacing the placeholder with that account's email:

```sql
UPDATE "User"
SET "role" = 'PLATFORM_ADMIN'
WHERE "email" = 'admin@example.com'
  AND "emailVerified" = true
  AND "deletedAt" IS NULL;
```

Confirm exactly one row was updated. Do not expose the admin password or grant the role to an unverified account. The application prevents deactivation of the last active platform administrator. If maintenance mode is enabled, user dashboard and settings APIs return a maintenance response; login and admin access remain available.

## Run locally with Docker Compose

Docker Compose starts the Next.js app, Nginx, and Mailpit. PostgreSQL runs on the Windows host and is reached from Docker Desktop through `host.docker.internal`. OTP email is configured to use Google SMTP by default.

1. Copy `.env.example` to `.env` if `.env` does not already exist.
2. Set both database URLs to the Windows PostgreSQL port, database, role, and password. `DATABASE_URL` is used by commands running inside WSL; set its host to the Windows gateway from `ip route | awk '$1 == "default" { print $3; exit }'`. `DATABASE_URL_DOCKER` is used inside Docker and should use `host.docker.internal`. The examples use port `5433`, database `otw`, and a dedicated `otw_app` role. Use a URL-safe password (for example, generate one with `openssl rand -hex 32`) and keep `.env` out of source control.
3. Configure Google SMTP in `.env`: set `SMTP_USERNAME` and `SMTP_FROM` to your Gmail address, and set `SMTP_PASSWORD` to a Google App Password. A Google App Password requires 2-Step Verification; do not use your regular Google account password. Keep the app password in `.env` only.
4. Set `BETTER_AUTH_SECRET` to the output of `openssl rand -base64 32`.
5. Set `GROUP_REMINDER_CRON_SECRET` to a separate random value, for example `openssl rand -hex 32`. The app and reminder worker share this secret; do not reuse `BETTER_AUTH_SECRET`.
6. In pgAdmin, ensure the `otw` database exists and create a dedicated login role with access to that database and `USAGE`/`CREATE` privileges on its `public` schema. Set its password to the same value used in `DATABASE_URL`; do not use a PostgreSQL superuser for the application.
7. Start the stack:

   ```bash
   docker compose up --build -d
   ```

8. Open [http://localhost:8080](http://localhost:8080). Mailpit remains available at [http://localhost:8025](http://localhost:8025) for local SMTP testing when `SMTP_HOST=mailpit`, `SMTP_PORT=1025`, `SMTP_SECURE=false`, and credentials are empty.

Prisma migrations run before the app starts. The one-shot migration container initializes the pinned Prisma migration module before applying migrations, so the deployment host must be able to reach the npm registry at startup. The Windows PostgreSQL service must accept connections from Docker Desktop; keep its port private to the development machine/network. Use `docker compose logs -f app` to inspect application logs.
The `group-reminder-worker` checks due dates every 15 minutes. Group admins can configure daily, weekly, selected weekdays, or monthly dates; reminders are sent only to verified members whose approved contributions are below the monthly target. Delivery attempts are recorded and failed sends may be retried. Configure SMTP before enabling reminders.

Before deploying schema changes, create and validate a PostgreSQL backup using the instructions below. The Compose migration service applies committed migrations before starting the application.

`docker compose down` stops the application services. It does not stop or delete the Windows PostgreSQL database.

## Run Next.js directly

Start PostgreSQL and configure SMTP first. Commands such as `npx prisma migrate dev` use `DATABASE_URL` and load it from `.env`; Google SMTP settings remain the same.

```bash
npm ci
npm run db:generate
npm run db:migrate:dev
npm run dev
```

## PostgreSQL backup and restore

Backups use PostgreSQL's custom archive format, are validated with `pg_restore --list`, and are written with owner-only file permissions under `backups/postgres/`. The directory is ignored by Git because database backups may contain sensitive user data.

Create a backup before deployment or before a database change:

```bash
mkdir -p backups/postgres
chmod 700 backups/postgres
LOCAL_UID="$(id -u)" LOCAL_GID="$(id -g)" docker compose run --rm backup
```

The generated archive is named `otw-<UTC timestamp>.dump`. Store an additional copy in secure, access-controlled storage; this local command does not schedule recurring production backups.

To restore into a **new, empty** PostgreSQL database, use a compatible `pg_restore` and a deployment connection URL that is available only through the deployment environment:

```bash
pg_restore --no-owner --no-acl --dbname="$PRODUCTION_DATABASE_URL" backups/postgres/otw-<UTC timestamp>.dump
```

Do not restore over a database containing data unless you have separately reviewed and approved the replacement procedure. Test restoration before relying on a backup.

## Tests and CI/CD

```bash
npm run lint
npm test
```

The authentication integration test requires PostgreSQL and Mailpit. With both services running and the environment variables configured, run:

```bash
AUTH_INTEGRATION=1 npm run test:integration
```

GitHub Actions runs lint, unit/integration tests, application build, and Docker image build. After those checks pass on `main` or a version tag, it publishes and signs the image in GitHub Container Registry (GHCR). Production server deployment is not configured because no hosting target has been selected.

## Production configuration

Do not use the example secrets in production. Set a strong `BETTER_AUTH_SECRET`, a separate strong `GROUP_REMINDER_CRON_SECRET`, an HTTPS `BETTER_AUTH_URL`, and production SMTP credentials (Google App Password or a dedicated email provider credential) through the deployment environment. Terminate TLS at Nginx or a trusted upstream proxy and preserve the original `X-Forwarded-Proto` header. Keep `.env` out of source control.

See [docs/requirements-and-architecture.md](./docs/requirements-and-architecture.md) for the SRS, schema, architecture, and scope boundaries.
