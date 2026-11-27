#!/usr/bin/env bash
# =============================================================================
# Yadette — prepare an Ubuntu/Debian server that already runs aaPanel
#
# Run as root from the repo root:
#   sudo bash deploy/setup-aapanel.sh
#
# The supported setup path for Yadette on Ubuntu + aaPanel. It:
#   - installs Docker + Compose if missing
#   - adds 2 GB of swap when RAM is low
#   - checks the host ports the bot would use
#
# It deliberately does NOT:
#   - touch UFW, firewalld, or the aaPanel firewall
#   - install another web server (aaPanel's nginx already owns 80/443)
#   - open any inbound port
#
# The bot uses Telegram long polling, so with no domain it needs zero inbound
# ports: it only makes outbound HTTPS requests to api.telegram.org.
# =============================================================================

set -euo pipefail

if [ "$(id -u)" -ne 0 ]; then
  echo "error: run as root (sudo bash $0)" >&2
  exit 1
fi

if ! command -v apt-get >/dev/null 2>&1; then
  echo "error: this script supports Debian/Ubuntu (apt) only." >&2
  exit 1
fi

if [ -d /www/server/panel ] || command -v bt >/dev/null 2>&1; then
  echo "==> aaPanel detected; its nginx and firewall are left untouched"
else
  echo "==> note: aaPanel was not detected. Continuing anyway without touching"
  echo "    the firewall; this guide targets Ubuntu + aaPanel."
fi

export DEBIAN_FRONTEND=noninteractive

echo "==> installing base packages"
apt-get update -y
apt-get install -y ca-certificates curl git

echo "==> installing Docker"
if command -v docker >/dev/null 2>&1; then
  echo "    docker already installed: $(docker --version)"
else
  curl -fsSL https://get.docker.com | sh
fi
systemctl enable --now docker

if ! docker info >/dev/null 2>&1; then
  echo "error: Docker is installed but the daemon is not reachable." >&2
  echo "       Start it with: sudo systemctl start docker" >&2
  exit 1
fi

if ! docker compose version >/dev/null 2>&1; then
  echo "==> installing the Docker Compose plugin"
  if ! apt-get install -y docker-compose-plugin; then
    echo "error: Docker Compose is still missing." >&2
    echo "       Install it from aaPanel's Docker app, or run:" >&2
    echo "       curl -fsSL https://get.docker.com | sh" >&2
    echo "       then re-run this script." >&2
    exit 1
  fi
fi

# The person who called sudo should not need sudo for every compose command.
if [ -n "${SUDO_USER:-}" ] && [ "$SUDO_USER" != "root" ]; then
  usermod -aG docker "$SUDO_USER"
  echo "    added $SUDO_USER to the docker group (log out and back in to apply)"
fi

echo "==> checking swap"
mem_mb="$(awk '/MemTotal/ {print int($2 / 1024)}' /proc/meminfo)"
swap_mb="$(awk '/SwapTotal/ {print int($2 / 1024)}' /proc/meminfo)"
if [ "$mem_mb" -lt 2048 ] && [ "$swap_mb" -eq 0 ]; then
  echo "    RAM is ${mem_mb} MB; creating a 2 GB swap file for the Docker build"
  if ! fallocate -l 2G /swapfile 2>/dev/null; then
    dd if=/dev/zero of=/swapfile bs=1M count=2048 status=none
  fi
  chmod 600 /swapfile
  mkswap /swapfile >/dev/null
  swapon /swapfile
  grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
  sysctl -w vm.swappiness=10 >/dev/null
  grep -q '^vm.swappiness' /etc/sysctl.conf || echo 'vm.swappiness=10' >> /etc/sysctl.conf
else
  echo "    RAM ${mem_mb} MB, swap ${swap_mb} MB — nothing to do"
fi

echo "==> checking host ports used by the bot"
port_in_use() {
  command -v ss >/dev/null 2>&1 || return 1
  ss -ltn 2>/dev/null | awk '{print $4}' | grep -Eq "[:.]$1$"
}

check_port() {
  local port="$1" label="$2" advice="$3"
  if port_in_use "$port"; then
    echo "    warning: port ${port} (${label}) is already in use."
    echo "             ${advice}"
  fi
}

check_port 5432 "PostgreSQL host port" \
  "Set POSTGRES_PORT=5433 in .env before starting (the container port stays 5432)."
check_port 8080 "payment callback" \
  "Only needed for live Zarinpal; set PAYMENT_CALLBACK_PORT=18080 in .env if busy."
check_port 8081 "calendar feed" \
  "Only needed with a domain; set CALENDAR_FEED_PORT=18081 in .env if busy."
check_port 8082 "mini app" \
  "Only needed with a domain; set WEBAPP_PORT=18082 in .env if busy."

echo "==> preparing the backup directory"
mkdir -p /var/backups/yadette
chmod 700 /var/backups/yadette

echo
echo "==> done"
docker --version
docker compose version
echo
echo "aaPanel checklist:"
echo "  - do NOT open 5432/8080/8081/8082 in the aaPanel firewall"
echo "  - the bot only needs outbound HTTPS to api.telegram.org"
echo "  - no domain is needed: the bot sends .ics files instead of calendar links"
echo
echo "Next:"
echo "  cd /www/wwwroot/yadette"
echo "  chmod +x deploy/*.sh && ./deploy/install.sh"
echo
echo "Full guide: docs/DEPLOY.md"
