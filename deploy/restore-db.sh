#!/usr/bin/env bash
# =============================================================================
# Yadette — restore a backup created by backup-db.sh
#
#   ./deploy/restore-db.sh /var/backups/yadette/yadette-20260101-030000.sql.gz
#
# THIS REPLACES EVERY TABLE IN THE CURRENT DATABASE. The dump contains DROP
# statements. The bot is stopped for the restore and started again at the end.
# =============================================================================

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

FILE="${1:-}"
if [ -z "$FILE" ] || [ ! -f "$FILE" ]; then
  echo "usage: $0 /path/to/yadette-YYYYMMDD-HHMMSS.sql.gz" >&2
  exit 1
fi

gzip -t "$FILE"

echo "About to replace the database with:"
echo "  $FILE"
read -r -p "Type 'yes' to continue: " answer
if [ "$answer" != "yes" ]; then
  echo "aborted"
  exit 1
fi

docker compose up -d db
docker compose stop bot

echo "==> restoring"
gunzip -c "$FILE" | docker compose exec -T db sh -c \
  'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"'

echo "==> starting bot"
docker compose up -d bot
docker compose logs --tail=20 bot

echo "Restore finished. Check /health in Telegram."
