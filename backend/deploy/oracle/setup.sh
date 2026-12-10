#!/usr/bin/env bash
# Sets up (or updates) the Pav Dental API on one Ubuntu server, such as an
# Oracle Cloud Always Free instance. Run it from the repository checkout:
#
#   sudo bash backend/deploy/oracle/setup.sh api.example.com
#
# Safe to run again: it keeps existing passwords, settings and data, and
# rebuilds and restarts the services with the code that is checked out.
set -euo pipefail

DOMAIN="${1:-}"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BASE=/opt/pavdental
DATA="$BASE/data"
BACKEND_ENV="$BASE/backend.env"
COMPOSE_ENV="$HERE/.env"

if [ "$(id -u)" -ne 0 ]; then
  echo "Run with sudo." >&2
  exit 1
fi

say() { printf '\n==> %s\n' "$1"; }

say "Installing Docker from Ubuntu's own packages"
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq docker.io docker-compose-v2 openssl iptables-persistent >/dev/null
systemctl enable --now docker >/dev/null

# A 1 GB server needs swap to build the API image.
if ! swapon --show | grep -q /swapfile; then
  say "Adding 2 GB of swap"
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile >/dev/null
  swapon /swapfile
  grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

# Oracle's Ubuntu images reject new connections in iptables even when the
# cloud firewall (security list) allows them. Open 80 and 443 here too.
say "Opening ports 80 and 443 in the server's firewall"
for port in 80 443; do
  if ! iptables -C INPUT -p tcp --dport "$port" -m state --state NEW -j ACCEPT 2>/dev/null; then
    # Insert before the first REJECT rule; append when there is none.
    reject_at="$(iptables -L INPUT --line-numbers -n | awk '$2 == "REJECT" { print $1; exit }')"
    if [ -n "$reject_at" ]; then
      iptables -I INPUT "$reject_at" -p tcp --dport "$port" -m state --state NEW -j ACCEPT
    else
      iptables -A INPUT -p tcp --dport "$port" -m state --state NEW -j ACCEPT
    fi
  fi
done
netfilter-persistent save >/dev/null

say "Creating data folders in $DATA"
mkdir -p "$DATA"/{postgres,redis,openwa,uploads,caddy} "$BASE/backups"
chown 1000:1000 "$DATA/uploads"   # the API runs as the image's "node" user
chmod 700 "$BASE/backups"

if [ ! -f "$COMPOSE_ENV" ]; then
  if [ -z "$DOMAIN" ]; then
    echo "First run: give the API's domain, e.g. sudo bash $0 api.example.com" >&2
    exit 1
  fi
  case "$(uname -m)" in
    aarch64 | arm64) postgis=imresamu/postgis:16-3.4 ;;
    *) postgis=postgis/postgis:16-3.4 ;;
  esac
  say "Writing $COMPOSE_ENV with new random passwords"
  umask 077
  cat > "$COMPOSE_ENV" <<EOF
API_DOMAIN=$DOMAIN
POSTGIS_IMAGE=$postgis
POSTGRES_PASSWORD=$(openssl rand -hex 24)
REDIS_PASSWORD=$(openssl rand -hex 24)
DATA_DIR=$DATA
BACKEND_ENV_FILE=$BACKEND_ENV
EOF
  umask 022
elif [ -n "$DOMAIN" ]; then
  sed -i "s|^API_DOMAIN=.*|API_DOMAIN=$DOMAIN|" "$COMPOSE_ENV"
fi

if [ ! -f "$BACKEND_ENV" ]; then
  install -m 600 "$HERE/backend.env.example" "$BACKEND_ENV"
  say "Next: fill in $BACKEND_ENV, then run this script again"
  echo "Copy each value from the API's current host (Render). See README.md."
  exit 0
fi
if grep -q 'REPLACE_ME' "$BACKEND_ENV"; then
  say "$BACKEND_ENV still has REPLACE_ME values; fill them in and run again"
  grep -n 'REPLACE_ME' "$BACKEND_ENV" | cut -d= -f1
  exit 1
fi
chmod 600 "$BACKEND_ENV"

say "Building and starting the services (the first build takes a few minutes)"
cd "$HERE"
docker compose up -d --build --remove-orphans
docker image prune -f >/dev/null

say "Installing the nightly database backup (03:15, keeps 14 days)"
cat > /etc/cron.d/pavdental-backup <<EOF
15 3 * * * root bash $HERE/backup.sh >> /var/log/pavdental-backup.log 2>&1
EOF

say "Done"
docker compose ps
echo
echo "Check: curl -s https://$(grep '^API_DOMAIN=' "$COMPOSE_ENV" | cut -d= -f2)/livez"
