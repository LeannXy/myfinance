# OTW

OTW (Optimalisasi Tunai & Wawasan) is a responsive personal-finance application built with Next.js App Router, TypeScript, Tailwind CSS, PostgreSQL, Prisma, and Better Auth.

## Current implementation

- Registration uses email/password and requires a six-digit email OTP before login.
- OTPs are sent using SMTP and stored as keyed HMAC digests. They expire after 10 minutes and allow up to five verification attempts.
- Better Auth manages password hashing and server-side sessions. Authenticated users receive a personal workspace with the `OWNER` role.
- Dashboard routes require a valid session.
- Financial transactions, profile preferences, shared cash, and platform-admin pages remain UI prototypes and are not persisted or protected by feature-level RBAC yet.

## Run locally with Docker Compose

Docker Compose starts the Next.js app, Nginx, and Mailpit for local OTP delivery. PostgreSQL runs on the Windows host and is reached from Docker Desktop through `host.docker.internal`.

1. Copy `.env.example` to `.env` if `.env` does not already exist.
2. Set `DATABASE_URL` to the Windows PostgreSQL host, port, database, role, and password. The example uses port `5433`, database `otw`, and a dedicated `otw_app` role. Use a URL-safe password (for example, generate one with `openssl rand -hex 32`) and keep `.env` out of source control.
3. Set `BETTER_AUTH_SECRET` to the output of `openssl rand -base64 32`.
4. In pgAdmin, ensure the `otw` database exists and create a dedicated login role with access to that database and `USAGE`/`CREATE` privileges on its `public` schema. Set its password to the same value used in `DATABASE_URL`; do not use a PostgreSQL superuser for the application.
5. Start the stack:

   ```bash
   docker compose up --build -d
   ```

6. Open [http://localhost:8080](http://localhost:8080). OTP messages appear at [http://localhost:8025](http://localhost:8025).

Prisma migrations run before the app starts. The Windows PostgreSQL service must accept connections from Docker Desktop; keep its port private to the development machine/network. Use `docker compose logs -f app` to inspect application logs.

`docker compose down` stops the application services. It does not stop or delete the Windows PostgreSQL database.

## Run Next.js directly

Start PostgreSQL and an SMTP server first. When running Next.js inside WSL rather than Docker, use the Windows host address reachable from WSL in `DATABASE_URL` and set `SMTP_HOST=localhost`.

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

Do not use the example secrets in production. Set a strong `BETTER_AUTH_SECRET`, an HTTPS `BETTER_AUTH_URL`, and credentials for a production SMTP service through the deployment environment. Terminate TLS at Nginx or a trusted upstream proxy and preserve the original `X-Forwarded-Proto` header. Keep `.env` out of source control.

See [docs/requirements-and-architecture.md](./docs/requirements-and-architecture.md) for the SRS, schema, architecture, and scope boundaries.
