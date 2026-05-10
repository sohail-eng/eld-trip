#!/usr/bin/env bash
# One-shot deploy for Ubuntu VPS: Django (gunicorn) on :8007, static SPA on :3007
#
# Usage:
#   ./deploy.sh                           # defaults: browser/API host = dev-link.cloud (see below)
#   ./deploy.sh https://dev-link.cloud/
#   export DEPLOY_BROWSER_HOST=my.net && ./deploy.sh   # override public hostname
#   export DEPLOY_PUBLIC_HOST=72.62.175.219 && ./deploy.sh   # add VPS IP to ALLOWED_HOSTS + CORS
# Optional extras:
#   export DEPLOY_EXTRA_ALLOWED_HOSTS=...
#   export DEPLOY_CORS_EXTRA_ORIGINS=http://old-host:3007
#   ./deploy.sh stop
#   ./deploy.sh --install-deps
#
set -euo pipefail

# Strip http(s)://, path, and trailing slash from a host argument.
normalize_host() {
  local h="$1"
  h="${h#http://}"
  h="${h#https://}"
  h="${h%%/*}"
  h="${h%%:*}"
  echo "$h"
}

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_PORT=8007
FRONTEND_PORT=3007
# Hostname browsers use (SPA + API URLs). MUST match the site you open (fixes CORS vs IP mismatch).
DEPLOY_BROWSER_HOST="${DEPLOY_BROWSER_HOST:-dev-link.cloud}"
DEPLOY_DIR="$ROOT/.deploy"
LOG_DIR="$ROOT/logs"
mkdir -p "$DEPLOY_DIR" "$LOG_DIR"

die() { echo "Error: $*" >&2; exit 1; }

require_cmd() {
  command -v "$1" &>/dev/null || die "Missing '$1'. Install it or run: $0 --install-deps"
}

stop_services() {
  local killed=0
  if [[ -f "$DEPLOY_DIR/backend.pid" ]]; then
    local bp
    bp="$(cat "$DEPLOY_DIR/backend.pid")"
    if kill -0 "$bp" 2>/dev/null; then
      kill "$bp" 2>/dev/null || true
      echo "Stopped backend (PID $bp)"
      killed=1
    fi
    rm -f "$DEPLOY_DIR/backend.pid"
  fi
  if [[ -f "$DEPLOY_DIR/frontend.pid" ]]; then
    local fp
    fp="$(cat "$DEPLOY_DIR/frontend.pid")"
    if kill -0 "$fp" 2>/dev/null; then
      kill "$fp" 2>/dev/null || true
      echo "Stopped frontend (PID $fp)"
      killed=1
    fi
    rm -f "$DEPLOY_DIR/frontend.pid"
  fi
  if [[ "$killed" -eq 0 ]]; then
    echo "No running deploy PIDs found in $DEPLOY_DIR"
  fi
}

install_system_deps() {
  require_cmd sudo
  sudo apt-get update
  sudo apt-get install -y python3 python3-venv python3-pip curl ca-certificates
  if ! command -v node &>/dev/null; then
    echo ""
    echo "Node.js not found. Install Node 20+ (example using NodeSource):"
    echo "  curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -"
    echo "  sudo apt-get install -y nodejs"
    echo ""
    die "Install Node.js and re-run ./deploy.sh"
  fi
}

if [[ "${1:-}" == "stop" ]]; then
  stop_services
  exit 0
fi

if [[ "${1:-}" == "--install-deps" ]]; then
  install_system_deps
  exit 0
fi

# Optional: extra host for Django ALLOWED_HOSTS / CORS (e.g. VPS IP when DNS points at it)
SERVER_HOST="${1:-${DEPLOY_PUBLIC_HOST:-}}"
if [[ -n "$SERVER_HOST" ]]; then
  SERVER_HOST="$(normalize_host "$SERVER_HOST")"
fi
if [[ -z "$SERVER_HOST" ]]; then
  SERVER_HOST="$(hostname -I 2>/dev/null | awk '{print $1}' || true)"
fi
if [[ -z "$SERVER_HOST" ]]; then
  SERVER_HOST="127.0.0.1"
fi

BROWSER_HOST="$(normalize_host "$DEPLOY_BROWSER_HOST")"

require_cmd python3
require_cmd npm

echo "==> Browser hostname (CORS + VITE_API_URL): $BROWSER_HOST"
echo "==> Also allowing server host: $SERVER_HOST (ALLOWED_HOSTS + CORS)"
echo "==> Backend http://0.0.0.0:$BACKEND_PORT  |  Frontend http://0.0.0.0:$FRONTEND_PORT"

# --- Backend ---
if [[ ! -d "$ROOT/backend/.venv" ]]; then
  echo "==> Creating Python venv..."
  python3 -m venv "$ROOT/backend/.venv"
fi
# shellcheck source=/dev/null
source "$ROOT/backend/.venv/bin/activate"
pip install -q -r "$ROOT/backend/requirements.txt"
export DJANGO_SECRET_KEY="${DJANGO_SECRET_KEY:-$(openssl rand -hex 32)}"
export DJANGO_DEBUG="${DJANGO_DEBUG:-false}"
export DJANGO_ALLOWED_HOSTS="localhost,127.0.0.1,${BROWSER_HOST},${SERVER_HOST}"
if [[ -n "${DEPLOY_EXTRA_ALLOWED_HOSTS:-}" ]]; then
  export DJANGO_ALLOWED_HOSTS="${DJANGO_ALLOWED_HOSTS},${DEPLOY_EXTRA_ALLOWED_HOSTS}"
fi

# Origin must match the URL in the address bar (e.g. http://dev-link.cloud:3007 — not raw IP).
CORS_ALLOWED_ORIGINS="http://${BROWSER_HOST}:${FRONTEND_PORT},http://${SERVER_HOST}:${FRONTEND_PORT},http://127.0.0.1:${FRONTEND_PORT},http://localhost:${FRONTEND_PORT}"
if [[ -n "${DEPLOY_CORS_EXTRA_ORIGINS:-}" ]]; then
  CORS_ALLOWED_ORIGINS="${CORS_ALLOWED_ORIGINS},${DEPLOY_CORS_EXTRA_ORIGINS}"
fi
export CORS_ALLOWED_ORIGINS
(
  cd "$ROOT/backend"
  python manage.py migrate --noinput
)

stop_services || true

echo "==> Starting gunicorn on :$BACKEND_PORT..."
nohup gunicorn config.wsgi:application \
  --bind "0.0.0.0:${BACKEND_PORT}" \
  --workers 2 \
  --access-logfile "$LOG_DIR/backend-access.log" \
  --error-logfile "$LOG_DIR/backend-error.log" \
  --chdir "$ROOT/backend" \
  >"$LOG_DIR/backend-stdout.log" 2>&1 &
echo $! >"$DEPLOY_DIR/backend.pid"

# --- Frontend --- (API URL must be the same host users type in the browser, usually the domain)
echo "==> Building frontend (VITE_API_URL=http://${BROWSER_HOST}:${BACKEND_PORT})..."
(
  cd "$ROOT/frontend"
  npm ci --silent 2>/dev/null || npm install --silent
  VITE_API_URL="http://${BROWSER_HOST}:${BACKEND_PORT}" npm run build
)

echo "==> Starting static server on :$FRONTEND_PORT..."
cd "$ROOT/frontend"
nohup npx --yes serve@14 dist -l "$FRONTEND_PORT" -s \
  >"$LOG_DIR/frontend.log" 2>&1 &
echo $! >"$DEPLOY_DIR/frontend.pid"

sleep 1
if kill -0 "$(cat "$DEPLOY_DIR/backend.pid")" 2>/dev/null; then
  echo "Backend PID $(cat "$DEPLOY_DIR/backend.pid") OK"
else
  die "Backend failed to start. See $LOG_DIR/backend-error.log"
fi
if kill -0 "$(cat "$DEPLOY_DIR/frontend.pid")" 2>/dev/null; then
  echo "Frontend PID $(cat "$DEPLOY_DIR/frontend.pid") OK"
else
  die "Frontend failed to start. See $LOG_DIR/frontend.log"
fi

echo ""
echo "Done. Open in browser:"
echo "  http://${BROWSER_HOST}:${FRONTEND_PORT}"
echo "API (for curl / tools):"
echo "  curl -s http://${BROWSER_HOST}:${BACKEND_PORT}/api/health/"
echo "  curl -s http://${SERVER_HOST}:${BACKEND_PORT}/api/health/"
echo "Stop:"
echo "  $ROOT/deploy.sh stop"
echo "Logs: $LOG_DIR"
