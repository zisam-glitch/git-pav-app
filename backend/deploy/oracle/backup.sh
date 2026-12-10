#!/usr/bin/env bash
# Nightly database backup for the single-server setup (setup.sh installs the
# cron entry). Keeps 14 days in /opt/pavdental/backups. These copies sit on
# the same server: copy them somewhere else too before real patients use it.
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEST=/opt/pavdental/backups
STAMP="$(date -u +%Y-%m-%dT%H%MZ)"
FILE="$DEST/pavdental-$STAMP.sql.gz"

umask 077
mkdir -p "$DEST"
cd "$HERE"
docker compose exec -T postgres pg_dump -U pavdental --format=plain --no-owner pavdental | gzip > "$FILE.partial"
mv "$FILE.partial" "$FILE"
find "$DEST" -name 'pavdental-*.sql.gz' -mtime +14 -delete
echo "$(date -u +%FT%TZ) backup written: $(basename "$FILE") ($(du -h "$FILE" | cut -f1))"
