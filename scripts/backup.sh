#!/bin/sh
# Backs up the database and the uploaded files of a running Athar stack.
#
#   ./scripts/backup.sh [destination-directory]      (default: ./backups)
#
# Produces two files stamped with the same UTC time:
#   athar-db-YYYYmmdd-HHMMSS.dump         PostgreSQL custom-format dump (pg_restore)
#   athar-uploads-YYYYmmdd-HHMMSS.tar.gz  photographs, documents, audio and video sent by families
# Run it from the project directory, on the server, e.g. every night from cron.
# Keep copies on another machine: backups contain personal data, store them encrypted.
set -eu

DEST="${1:-./backups}"
STAMP="$(date -u +%Y%m%d-%H%M%S)"
mkdir -p "$DEST"
umask 077

echo "[backup] database → $DEST/athar-db-$STAMP.dump"
docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom --no-owner' \
  > "$DEST/athar-db-$STAMP.dump"

echo "[backup] uploads  → $DEST/athar-uploads-$STAMP.tar.gz"
docker compose exec -T app tar -czf - -C /data uploads > "$DEST/athar-uploads-$STAMP.tar.gz"

# refuse to leave an empty dump behind (for instance when the stack is not running)
[ -s "$DEST/athar-db-$STAMP.dump" ] || { echo "[backup] ERROR: the database dump is empty" >&2; exit 1; }
ls -lh "$DEST/athar-db-$STAMP.dump" "$DEST/athar-uploads-$STAMP.tar.gz"
echo "[backup] done"
