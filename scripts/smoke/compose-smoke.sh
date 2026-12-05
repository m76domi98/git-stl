#!/usr/bin/env bash
# Brings up the Compose stack in dev mode under its own project name, ports
# and throwaway passwords, runs the smoke flow, then tears everything down.
# On failure the container logs are written to $SMOKE_LOG.
set -euo pipefail

root="$(cd "$(dirname "$0")/../.." && pwd)"
project="${SMOKE_PROJECT:-tessera-smoke}"
backend_port="${SMOKE_BACKEND_PORT:-3101}"
log_file="${SMOKE_LOG:-$root/compose-smoke.log}"
env_file="$(mktemp)"

random_secret() { openssl rand -hex 32; }

cat >"$env_file" <<EOF
POSTGRES_PASSWORD=$(random_secret)
APP_DB_PASSWORD=$(random_secret)
AUTH_DB_PASSWORD=$(random_secret)
DB_CONTEXT_KEY=$(random_secret)
AUTH_MODE=dev
NODE_ENV=development
BACKEND_PORT=$backend_port
POSTGRES_PORT=${SMOKE_POSTGRES_PORT:-5532}
GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=
JWT_SECRET=
SESSION_SECRET=
GITHUB_TOKEN_ENCRYPTION_KEY=
EOF

compose() {
  docker compose -p "$project" --env-file "$env_file" -f "$root/docker-compose.yml" "$@"
}

cleanup() {
  local status=$?
  if [ "$status" -ne 0 ]; then
    compose logs --no-color >"$log_file" 2>&1 || true
    echo "Smoke test failed; container logs are in $log_file" >&2
  fi
  compose down -v --remove-orphans >/dev/null 2>&1 || true
  rm -f "$env_file"
  exit "$status"
}
trap cleanup EXIT

# The frontend isn't part of this flow. Geometry isn't a dependency of the
# backend in Compose, so it is named here.
compose up -d --build --wait backend geometry
node "$root/scripts/smoke/flow.mjs" "http://127.0.0.1:$backend_port"
