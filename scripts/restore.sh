#!/bin/sh
# Restores a backup made by scripts/backup.sh into the running stack.
#
#   ./scripts/restore.sh backups/athar-db-STAMP.dump [backups/athar-uploads-STAMP.tar.gz]
#
# WARNING: this REPLACES the current database content (and the uploaded files when the archive is
# given). The script asks for confirmation; set ATHAR_RESTORE_CONFIRM=yes to skip the question.
set -eu

DUMP="${1:?usage: restore.sh <athar-db-*.dump> [athar-uploads-*.tar.gz]}"
UPLOADS="${2:-}"
[ -s "$DUMP" ] || { echo "[restore] not found or empty: $DUMP" >&2; exit 1; }
[ -z "$UPLOADS" ] || [ -s "$UPLOADS" ] || { echo "[restore] not found or empty: $UPLOADS" >&2; exit 1; }

if [ "${ATHAR_RESTORE_CONFIRM:-}" != "yes" ]; then
  printf "This replaces the current database%s. Type 'restore' to continue: " "${UPLOADS:+ and uploaded files}"
  read -r answer
  [ "$answer" = "restore" ] || { echo "[restore] cancelled"; exit 1; }
fi

echo "[restore] stopping the application"
docker compose stop video-worker app

echo "[restore] database ← $DUMP"
docker compose exec -T db sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --no-owner --no-acl --single-transaction' < "$DUMP"

if [ -n "$UPLOADS" ]; then
  echo "[restore] uploads  ← $UPLOADS"
  docker compose run --rm -T --no-deps --entrypoint sh app -c 'rm -rf /data/uploads/* && tar -xzf - -C /data' < "$UPLOADS"
fi

echo "[restore] starting the application (pending migrations are applied at start)"
docker compose up -d app video-worker
echo "[restore] done. Check the audit journal integrity badge in the back office."
