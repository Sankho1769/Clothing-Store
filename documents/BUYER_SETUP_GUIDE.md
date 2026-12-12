# Zequee Buyer Setup Guide

This guide configures an **independent development copy**. It does not make this portfolio a production-ready commerce service. Never use the owner’s `.env.local`, database, certificates, or credentials. Create buyer-owned accounts and secrets.

## Prerequisites

- Node.js 24.7 or newer (see `package.json` engines).
- npm and Git.
- Optional Docker Desktop for the local Redis service.
- A buyer-owned Supabase project for live PostgreSQL, Storage, and TLS acceptance.

## Clone and install

```powershell
git clone https://github.com/Sankho1769/Clothing-Store.git
cd Clothing-Store
npm ci
Copy-Item .env.example .env.local
```

The repository URL is currently publicly reachable. Confirm repository privacy with its owner before relying on it for confidential source distribution. Do not reuse credentials from another developer.

## Configure a buyer-owned Supabase project

1. Create an independent project and obtain its database connection strings, API URL, publishable key, server-only secret key, and current Supabase CA certificate from the official dashboard.
2. Put values directly in ignored `.env.local`; never commit it or paste secrets into issue trackers or chat.
3. Configure direct/session-pooler `POSTGRES_DIRECT_URL` for migrations and the transaction-pooler `POSTGRES_POOLER_URL` for runtime, using `sslmode=verify-full` and the verified CA path.
4. Configure `POSTGRES_ADMIN_URL` and `POSTGRES_WORKER_URL` with dedicated least-privilege identities. Do not reuse the migration login for application requests.
5. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` for Storage API verification. Keep `SUPABASE_SECRET_KEY` server-only; do not prefix it with `NEXT_PUBLIC_`.
6. Inspect target and migration plan before any write. For a new buyer-owned project only, follow the migration gate documented in `DATABASE_SCHEMA.md`; do not point setup commands at the existing Zequee development database.

Read-only checks:

```powershell
npm run db:plan
npm run db:verify:bootstrap
npm run db:verify
```

`npm run db:migrate` changes the target database and must only be used after confirming it is the new authorized buyer development project and reviewing `db:plan`.

## Redis

The preferred local option is the repository Redis Compose service. Set a unique `LOCAL_REDIS_PASSWORD` locally, then run:

```powershell
docker compose --env-file .env.local up -d redis
```

It binds to loopback, uses authentication, bounded memory and AOF. `REDIS_URL` must match the local host, port, and password. Memurai Developer is another Windows development-only option; review its current license and compatibility before installation. Neither local option is production Redis acceptance.

## Storage and email

The existing buckets are `product-media` and `studio-private`. Storage verification is synthetic and opt-in:

```powershell
$env:ZEQUEE_STORAGE_LIVE_TESTS='true'
npm run db:verify:storage
Remove-Item Env:ZEQUEE_STORAGE_LIVE_TESTS
```

The verifier uses the server-only key and cleans only its own uniquely named synthetic objects. It does not replace application ownership authorization. Current customer email dispatch is a dry-run boundary; no local mail-capture server command is included in `package.json`, and delivery is not implemented.

## Administrator and application

Do not insert an administrator directly into the database or use a shared default password. Use the documented authenticated onboarding procedure once an authorized bootstrap path and isolated test identity exist. Start the app with `npm run dev`; production builds use `npm run build` and `npm start` after production secrets and TLS are configured. No dedicated worker npm script is currently declared; inspect `src/lib/workers/` and the deployment design before operating a worker.

## Tests and container

```powershell
npm run lint
npm test
npm run test:e2e
npm run build
npm run security:secrets
npm run security:sbom
```

The live PostgreSQL test file is `tests/live-postgres-supabase.test.ts`. Do not describe PGlite tests as live PostgreSQL evidence. Docker Compose defines Redis and optional local PostgreSQL/MinIO services; do not assume MinIO is Supabase Storage parity. See `docker-compose.yml` and `docker-compose.local-services.yml` before starting services.

## Buyer-owned acceptance

Before commercial use, complete `PRODUCTION_REQUIREMENTS.md`, threat-model review, independent security testing, backup/restore, operational monitoring, legal and tax policies, service-provider contracts, and owner-approved launch gates. Payments, commercial email/shipping, public deployment, and Virtual Studio remain disabled pending separate approval.
