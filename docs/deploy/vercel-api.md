# Run the API on Vercel

Written 27 Dec 2026. The Docker image (Render and others) still works as before; this is a second way to host it.

## What is different on Vercel

- The server is paused between requests, so its timers don't run. `backend/vercel.json` calls `/api/cron/*` instead
  (`src/routes/cron.ts`): expired slots, reminders, van requests, deposit retries and emails every minute, and the
  audit and push checks less often. Van requests are checked every 60 seconds here, not every 30.
- Vercel runs these schedules **only on a project's production deployment**. So a test server is its own Vercel project,
  not a preview of the real one.
- Audit entries, pushes and emails finish after the reply. `src/middleware/after-response.ts` keeps the server awake for
  3 seconds after a read and 15 after a change.
- There is no disk, so photos and documents need an S3-style bucket.

## Setup

1. Vercel: new project from this repository, **Root Directory** `backend`. Region London (`lhr1`) is in `vercel.json`.
2. Postgres with the `postgis` and `btree_gist` extensions, in London.
3. Redis with TLS (`rediss://`).
4. A private storage bucket.
5. Settings, entered in Vercel by the owner and never in chat or git:

| Setting | Value |
|---|---|
| `APP_ENV` | `staging` for tests, `production` for patients. (Vercel always sets `NODE_ENV` to production itself) |
| `DATABASE_URL` | Not needed with the Supabase integration (`POSTGRES_PRISMA_URL` is used). Otherwise the **transaction pooler** address with `pgbouncer=true` |
| `RUN_MIGRATIONS` | `1` |
| `MIGRATE_DATABASE_URL` | Not needed with the Supabase integration (`POSTGRES_URL_NON_POOLING` is used). Otherwise the direct address |
| `ALLOW_SEED`, `SEED_DEMO_PASSWORD` | Test servers only: `demo` and a password of 12+ characters load the made-up clinic and accounts while building. The build refuses this when `APP_ENV` is production |
| `REDIS_URL` | Set by the Upstash integration |
| `CRON_SECRET` | Random, 32 characters or more. Without it no scheduled job runs |
| `S3_ENDPOINT`, `S3_BUCKET_NAME`, `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | From the bucket |
| Everything else | As in [`../PRODUCTION-CHECKLIST.md`](../PRODUCTION-CHECKLIST.md) |

`BOOTSTRAP_ADMIN_EMAIL` does nothing here. Create the first admin with `npm run create:admin`.

**Large photos.** Vercel refuses uploads over 4.5 MB by default, and the app allows 10 MB. Set the project's function
memory to 4 GB and `VERCEL_SUPPORT_LARGE_REQUEST_BODY=1` (a Vercel beta, up to 20 MB), then test with a large photo.

## Check it

- `/readyz` says database and Redis are ok.
- Vercel's Cron Jobs page shows `every-minute` returning 200.
- Hold a slot, leave it, and see it come free after its time runs out.
- Send a message and see the push arrive; check the audit log has an entry for it.

## Before real patients

Accept Vercel's data processing agreement and add it to `docs/compliance/dpa-tracker.md` for the API, not only the
website. Use a paid database with point-in-time recovery. Run the load test: a small connection pool behaves differently here.
