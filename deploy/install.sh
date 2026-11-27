#!/usr/bin/env bash
# =============================================================================
# Yadette — first install (run from the repo root, after cloning)
#
#   ./deploy/install.sh
#
# Asks for the bot token, generates a strong database password and calendar
# secret, writes .env from deploy/.env.production.example, and offers to start
# the stack. It refuses to overwrite an existing .env.
#
# Prerequisites: Docker + Compose and openssl.
# On an aaPanel server run this once first:
#   sudo bash deploy/setup-aapanel.sh
# =============================================================================

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

if [ -f .env ]; then
  echo "error: .env already exists; refusing to overwrite it." >&2
  echo "       Edit it directly, or move it away first." >&2
  exit 1
fi

if ! command -v docker >/dev/null 2>&1 || ! docker compose version >/dev/null 2>&1; then
  echo "error: Docker + Compose are required." >&2
  echo "       Run: sudo bash deploy/setup-aapanel.sh" >&2
  exit 1
fi

if ! command -v openssl >/dev/null 2>&1; then
  echo "error: openssl is required to generate secrets." >&2
  exit 1
fi

cp deploy/.env.production.example .env
chmod 600 .env

port_in_use() {
  command -v ss >/dev/null 2>&1 || return 1
  ss -ltn 2>/dev/null | awk '{print $4}' | grep -Eq "[:.]$1$"
}

# The Postgres container always listens on 5432 internally; only the host
# publish can clash with aaPanel's own PostgreSQL. Move just the host side.
if port_in_use 5432; then
  db_port=5433
  while port_in_use "$db_port" && [ "$db_port" -lt 5443 ]; do
    db_port=$((db_port + 1))
  done
  sed -i "s/^POSTGRES_PORT=.*/POSTGRES_PORT=${db_port}/" .env
  echo "==> host port 5432 is busy; PostgreSQL will use ${db_port} (localhost only)."
fi

# These two are unused without a domain/live payments, but the container still
# publishes them, so warn before `docker compose up` fails on a conflict.
for entry in "8080:PAYMENT_CALLBACK_PORT" "8081:CALENDAR_FEED_PORT" "8082:WEBAPP_PORT"; do
  port="${entry%%:*}"
  key="${entry##*:}"
  if port_in_use "$port"; then
    case "$port" in
      8080) alt=18080 ;;
      8081) alt=18081 ;;
      8082) alt=18082 ;;
    esac
    echo "warning: host port ${port} is busy. If startup fails, set ${key}=${alt} in .env."
  fi
done

printf 'BOT_TOKEN (from @BotFather, input hidden): '
IFS= read -r -s bot_token
printf '\n'

if [ -z "$bot_token" ] || [[ "$bot_token" != *:* ]]; then
  echo "error: that does not look like a Telegram bot token." >&2
  rm -f .env
  exit 1
fi

db_password="$(openssl rand -hex 24)"
feed_secret="$(openssl rand -hex 32)"

# The token is digits, ':', letters, '-' and '_'; the rest is hex. '|' is
# therefore a safe sed delimiter here.
sed -i "s|^BOT_TOKEN=.*|BOT_TOKEN=${bot_token}|" .env
sed -i "s|^POSTGRES_PASSWORD=.*|POSTGRES_PASSWORD=${db_password}|" .env
sed -i "s|^CALENDAR_FEED_SECRET=.*|CALENDAR_FEED_SECRET=${feed_secret}|" .env

chmod +x deploy/*.sh

echo
echo "==> .env created (permissions 600)"
echo "    The database password in .env is the only one that will work."
echo "    Back up .env somewhere safe and never commit it."
echo

read -r -p "Start the bot now? [y/N] " start_now
if [[ "$start_now" =~ ^[Yy]$ ]]; then
  docker compose up -d --build
  echo
  docker compose ps
  echo
  echo "Follow logs: docker compose logs -f bot"
else
  echo "Next step: docker compose up -d --build"
fi
