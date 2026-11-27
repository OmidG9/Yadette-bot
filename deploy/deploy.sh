#!/usr/bin/env bash
# =============================================================================
# Yadette — update a server that already runs the stack
#
#   cd /opt/yadette && ./deploy/deploy.sh
#
# Pulls the latest code, builds while the old bot keeps serving, takes a
# database backup, then applies migrations with the bot stopped and starts the
# new version. A failed backup aborts before anything is stopped; a failed
# migration leaves the bot stopped instead of running on a half-migrated DB.
#
# To skip the automatic backup (e.g. you already have one):
#   SKIP_BACKUP=1 ./deploy/deploy.sh
# =============================================================================

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

if ! command -v docker >/dev/null 2>&1; then
  echo "error: docker is not installed. Run deploy/setup-aapanel.sh first." >&2
  exit 1
fi

if ! docker compose version >/dev/null 2>&1; then
  echo "error: the Docker Compose plugin is missing (docker compose version failed)." >&2
  exit 1
fi

if [ ! -f .env ]; then
  echo "error: .env is missing. Copy deploy/.env.production.example to .env and fill it." >&2
  exit 1
fi

if grep -q '^POSTGRES_PASSWORD=change_me_to_a_long_random_value$' .env; then
  echo "error: POSTGRES_PASSWORD in .env is still the example value." >&2
  echo "       Generate one with: openssl rand -hex 24" >&2
  exit 1
fi

COMPOSE=(docker compose)

echo "==> 1/7 pulling latest code"
git pull --ff-only

echo "==> 2/7 building images (old bot keeps running)"
"${COMPOSE[@]}" build

echo "==> 3/7 making sure the database is up"
"${COMPOSE[@]}" up -d db

if [ "${SKIP_BACKUP:-0}" = "1" ]; then
  echo "==> 4/7 skipping backup (SKIP_BACKUP=1)"
else
  echo "==> 4/7 backing up the database before migration"
  if ! bash "$ROOT/deploy/backup-db.sh"; then
    echo "error: backup failed; refusing to migrate. Fix it, or re-run with SKIP_BACKUP=1." >&2
    exit 1
  fi
fi

echo "==> 5/7 stopping the bot for the migration window"
"${COMPOSE[@]}" stop bot

echo "==> 6/7 applying migrations"
"${COMPOSE[@]}" run --rm -T migrate

echo "==> 7/7 starting the new bot"
"${COMPOSE[@]}" up -d --remove-orphans bot

# Only dangling layers; tagged images and volumes are kept.
docker image prune -f >/dev/null

echo "==> waiting for the container to stay up"
sleep 5
if ! "${COMPOSE[@]}" ps --status running --services | grep -qx bot; then
  echo "error: bot is not running after deploy. Last logs:" >&2
  "${COMPOSE[@]}" logs --tail=50 bot >&2 || true
  exit 1
fi

echo
"${COMPOSE[@]}" ps
echo
echo "Deploy finished. Follow logs with: docker compose logs -f bot"
