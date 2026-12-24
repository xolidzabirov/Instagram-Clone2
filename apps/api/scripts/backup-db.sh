#!/usr/bin/env bash
set -euo pipefail

# Daily PostgreSQL backup script with 14-day local retention
BACKUP_DIR="${BACKUP_DIR:-./backups}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
TIMESTAMP="$(date -u +%Y%m%d_%H%M%S)"
TARGET_FILE="${BACKUP_DIR}/instagram_${TIMESTAMP}.sql.gz"

: "${DATABASE_URL:?DATABASE_URL must be set}"

mkdir -p "$BACKUP_DIR"
pg_dump "$DATABASE_URL" --no-owner --no-acl | gzip -9 > "$TARGET_FILE"

find "$BACKUP_DIR" -name "instagram_*.sql.gz" -type f -mtime +"$RETENTION_DAYS" -delete
echo "Backup created: $TARGET_FILE"
