#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-$HOME/phark-backups}"
CONTAINER_NAME="${CONTAINER_NAME:-phark-crm-postgres-1}"
DB_USER="${DB_USER:-phark}"
DB_NAME="${DB_NAME:-phark}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"

mkdir -p "$BACKUP_DIR"
STAMP="$(date -u +%Y-%m-%d_%H%M)"
TARGET_FILE="$BACKUP_DIR/phark-${STAMP}.sql.gz"
TMP_FILE="${TARGET_FILE}.tmp"

docker exec "$CONTAINER_NAME" pg_dump -U "$DB_USER" -d "$DB_NAME" --no-owner --no-acl | gzip -9 > "$TMP_FILE"
test -s "$TMP_FILE"
mv "$TMP_FILE" "$TARGET_FILE"

find "$BACKUP_DIR" -type f -name 'phark-*.sql.gz' -mtime +"$RETENTION_DAYS" -delete
ls -lh "$TARGET_FILE"
