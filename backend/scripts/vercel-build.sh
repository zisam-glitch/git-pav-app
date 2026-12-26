#!/bin/sh
# Vercel's build step. Migrations run only when RUN_MIGRATIONS=1, before the new
# code goes live, over a direct connection, because they don't work through a
# transaction pooler. A failure stops the deploy.
set -e
npx prisma generate

DIRECT_URL="${MIGRATE_DATABASE_URL:-$POSTGRES_URL_NON_POOLING}"
if [ "$RUN_MIGRATIONS" = "1" ]; then
  if [ -z "$DIRECT_URL" ]; then
    echo "RUN_MIGRATIONS=1 needs MIGRATE_DATABASE_URL or POSTGRES_URL_NON_POOLING" >&2
    exit 1
  fi
  DATABASE_URL="$DIRECT_URL" npx prisma migrate deploy
fi

# Made-up clinic and accounts, for a test server only.
if [ -n "$ALLOW_SEED" ]; then
  if [ "$APP_ENV" != "staging" ]; then
    echo "ALLOW_SEED is for test servers: it needs APP_ENV=staging" >&2
    exit 1
  fi
  NODE_ENV=staging DATABASE_URL="$DIRECT_URL" npx tsx prisma/seed.ts
fi
