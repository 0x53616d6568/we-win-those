#!/bin/sh
# Container start: wait for PostgreSQL, apply migrations, seed, then start the web server.
set -eu

# Placeholders from .env.example must not reach real operation.
case "${APP_SECRET:-}${POSTGRES_PASSWORD:-}${SEED_ADMIN_PASSWORD:-}" in
  *CHANGE_ME*)
    if [ "${DEMO_MODE:-false}" = "true" ]; then
      echo "[athar] WARNING: .env still contains CHANGE_ME placeholders. Acceptable for a demonstration only."
    else
      echo "[athar] ERROR: .env still contains CHANGE_ME placeholders (APP_SECRET, POSTGRES_PASSWORD or SEED_ADMIN_PASSWORD)." >&2
      echo "[athar]        Replace them before starting with DEMO_MODE=false." >&2
      exit 1
    fi ;;
esac

echo "[athar] applying database migrations (waits for the database)…"
npm run --silent db:migrate

if [ "${DEMO_MODE:-false}" = "true" ]; then
  echo "[athar] DEMO_MODE=true: loading reference data and the FICTIONAL demonstration dataset (skipped if records exist)…"
  npm run --silent db:seed -- --demo
else
  echo "[athar] loading reference data (governorates, first administrator account)…"
  npm run --silent db:seed
fi

echo "[athar] starting on port ${PORT:-3000}"
exec npm run --silent start
