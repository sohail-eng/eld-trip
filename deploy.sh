#!/usr/bin/env bash
# One-shot deploy for Ubuntu VPS: Django (gunicorn) on :8007, static SPA on :3007
#
# Usage:
#   ./deploy.sh https://dev-link.cloud/   # browser + API use this host (CORS, VITE_API_URL, ALLOWED_HOSTS)
#   ./deploy.sh dev-link.cloud
#   ./deploy.sh                           # uses $DEPLOY_PUBLIC_HOST, else first LAN IP
#   export DEPLOY_PUBLIC_HOST=dev-link.cloud && ./deploy.sh
# Optional (same machine, access by IP too — different browser Origin):
#   export DEPLOY_EXTRA_ALLOWED_HOSTS=72.62.175.219
#   export DEPLOY_CORS_EXTRA_ORIGINS=http://72.62.175.219:3007
#   ./deploy.sh dev-link.cloud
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

PUBLIC_HOST="${1:-${DEPLOY_PUBLIC_HOST:-}}"
if [[ -n "$PUBLIC_HOST" ]]; then
  PUBLIC_HOST="$(normalize_host "$PUBLIC_HOST")"
fi
if [[ -z "$PUBLIC_HOST" ]]; then
  PUBLIC_HOST="$(hostname -I 2>/dev/null | awk '{print $1}' || true)"
fi
if [[ -z "$PUBLIC_HOST" ]]; then
  PUBLIC_HOST="127.0.0.1"
fi

require_cmd python3
require_cmd npm

echo "==> Public host for API/CORS: $PUBLIC_HOST (pass another as arg if wrong)"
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
export DJANGO_ALLOWED_HOSTS="localhost,127.0.0.1,${PUBLIC_HOST}"
if [[ -n "${DEPLOY_EXTRA_ALLOWED_HOSTS:-}" ]]; then
  export DJANGO_ALLOWED_HOSTS="${DJANGO_ALLOWED_HOSTS},${DEPLOY_EXTRA_ALLOWED_HOSTS}"
fi

CORS_ALLOWED_ORIGINS="http://${PUBLIC_HOST}:${FRONTEND_PORT},http://127.0.0.1:${FRONTEND_PORT},http://localhost:${FRONTEND_PORT}"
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

# --- Frontend ---
echo "==> Building frontend (VITE_API_URL=http://${PUBLIC_HOST}:${BACKEND_PORT})..."
(
  cd "$ROOT/frontend"
  npm ci --silent 2>/dev/null || npm install --silent
  VITE_API_URL="http://${PUBLIC_HOST}:${BACKEND_PORT}" npm run build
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
echo "  http://${PUBLIC_HOST}:${FRONTEND_PORT}"
echo "API health:"
echo "  curl -s http://${PUBLIC_HOST}:${BACKEND_PORT}/api/health/"
echo "Stop:"
echo "  $ROOT/deploy.sh stop"
echo "Logs: $LOG_DIR"
