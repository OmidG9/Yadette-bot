#!/usr/bin/env bash
# =============================================================================
# Yadette — PostgreSQL backup
#
#   ./deploy/backup-db.sh
#   BACKUP_DIR=/mnt/backups KEEP_DAYS=30 ./deploy/backup-db.sh
#
# Writes a compressed, portable dump (no ownership/privileges) and deletes
# dumps older than KEEP_DAYS. Run the db service before using it.
#
# Daily cron for the deploy user:
#   0 3 * * * /opt/yadette/deploy/backup-db.sh >> "$HOME/yadette-backup.log" 2>&1
# =============================================================================

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

BACKUP_DIR="${BACKUP_DIR:-/var/backups/yadette}"
KEEP_DAYS="${KEEP_DAYS:-14}"
STAMP="$(date +%Y%m%d-%H%M%S)"
FILE="$BACKUP_DIR/yadette-$STAMP.sql.gz"

mkdir -p "$BACKUP_DIR"

if ! docker compose ps --status running --services | grep -qx db; then
  echo "error: the db service is not running. Start it with: docker compose up -d db" >&2
  exit 1
fi

echo "==> dumping database to $FILE"
# The container already has POSTGRES_USER/POSTGRES_DB in its environment.
docker compose exec -T db sh -c \
  'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --no-owner --no-privileges' \
  | gzip -9 > "$FILE"

if [ ! -s "$FILE" ] || ! gzip -t "$FILE" 2>/dev/null; then
  echo "error: backup looks empty or corrupt: $FILE" >&2
  rm -f "$FILE"
  exit 1
fi

# pg_dump writes a valid empty database as a small file; that is still a backup.
echo "    $(du -h "$FILE" | cut -f1) written"

echo "==> removing dumps older than $KEEP_DAYS days"
find "$BACKUP_DIR" -maxdepth 1 -name 'yadette-*.sql.gz' -type f -mtime "+$KEEP_DAYS" -print -delete

echo "==> done"
