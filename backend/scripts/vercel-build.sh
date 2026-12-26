#!/bin/sh
# Vercel's build step. Migrations run only when RUN_MIGRATIONS=1, before the new
# code goes live, over MIGRATE_DATABASE_URL: a direct connection, because
# migrations don't work through a transaction pooler. A failure stops the deploy.
set -e
npx prisma generate
if [ "$RUN_MIGRATIONS" = "1" ]; then
  if [ -z "$MIGRATE_DATABASE_URL" ]; then
    echo "RUN_MIGRATIONS=1 needs MIGRATE_DATABASE_URL (a direct database connection)" >&2
    exit 1
  fi
  DATABASE_URL="$MIGRATE_DATABASE_URL" npx prisma migrate deploy
fi
