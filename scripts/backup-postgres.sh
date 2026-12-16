#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-$HOME/phark-backups}"
CONTAINER_NAME="${CONTAINER_NAME:-phark-crm-postgres-1}"
DB_USER="${DB_USER:-phark}"
DB_NAME="${DB_NAME:-phark}"
MEDIA_VOLUME="${MEDIA_VOLUME:-phark_media}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
BACKUP_RCLONE_REMOTE="${BACKUP_RCLONE_REMOTE:-}"

mkdir -p "$BACKUP_DIR"
STAMP="$(date -u +%Y-%m-%d_%H%M)"
DUMP_FILE="$BACKUP_DIR/phark-${STAMP}.dump"
TMP_DUMP="${DUMP_FILE}.tmp"
MEDIA_FILE="$BACKUP_DIR/phark-media-${STAMP}.tar.gz"
TMP_MEDIA="${MEDIA_FILE}.tmp"

cleanup() {
  rm -f "$TMP_DUMP" "$TMP_MEDIA"
}
trap cleanup EXIT

docker exec "$CONTAINER_NAME" pg_dump -Fc -U "$DB_USER" -d "$DB_NAME" --no-owner --no-acl > "$TMP_DUMP"
test -s "$TMP_DUMP"
docker exec -i "$CONTAINER_NAME" pg_restore --list < "$TMP_DUMP" >/dev/null
mv "$TMP_DUMP" "$DUMP_FILE"

RESOLVED_MEDIA_VOLUME=""
if docker volume inspect "$MEDIA_VOLUME" >/dev/null 2>&1; then
  RESOLVED_MEDIA_VOLUME="$MEDIA_VOLUME"
else
  RESOLVED_MEDIA_VOLUME="$(docker volume ls --format '{{.Name}}' | grep -E "(^|_)${MEDIA_VOLUME}$" | head -n 1 || true)"
fi

if [ -n "$RESOLVED_MEDIA_VOLUME" ]; then
  docker run --rm -v "${RESOLVED_MEDIA_VOLUME}:/source:ro" alpine:3.20 tar -czf - -C /source . > "$TMP_MEDIA"
  test -s "$TMP_MEDIA"
  tar -tzf "$TMP_MEDIA" >/dev/null
  mv "$TMP_MEDIA" "$MEDIA_FILE"
fi

find "$BACKUP_DIR" -type f \( -name 'phark-*.dump' -o -name 'phark-*.sql.gz' -o -name 'phark-media-*.tar.gz' \) -mtime +"$RETENTION_DAYS" -delete

if [ -n "$BACKUP_RCLONE_REMOTE" ]; then
  command -v rclone >/dev/null 2>&1
  rclone copy "$DUMP_FILE" "$BACKUP_RCLONE_REMOTE"
  if [ -f "$MEDIA_FILE" ]; then
    rclone copy "$MEDIA_FILE" "$BACKUP_RCLONE_REMOTE"
  fi
fi

ls -lh "$DUMP_FILE"
if [ -f "$MEDIA_FILE" ]; then
  ls -lh "$MEDIA_FILE"
fi
