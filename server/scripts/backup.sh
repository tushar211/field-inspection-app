#!/bin/bash

# Exit on error
set -e

# Load environment configurations
ENV_PATH="$(dirname "$0")/../.env"
if [ -f "$ENV_PATH" ]; then
  export $(grep -v '^#' "$ENV_PATH" | xargs)
else
  echo "Error: Server environment variables file not found at $ENV_PATH"
  exit 1
fi

DATE=$(date +%Y-%m-%d)
BACKUP_DIR="/backups"

# Ensure backup folder exists
mkdir -p "$BACKUP_DIR"

echo "=== Starting Backup process: $DATE ==="

# 1. Backup PostgreSQL Database
if [ -n "$DATABASE_URL" ]; then
  echo "Dumping database schema and content..."
  pg_dump "$DATABASE_URL" > "$BACKUP_DIR/db-$DATE.sql"
  echo "Database backup saved to: $BACKUP_DIR/db-$DATE.sql"
else
  echo "Error: DATABASE_URL not set in server configuration."
  exit 1
fi

# 2. Backup Uploaded files
UPLOADS_DIR="$(dirname "$0")/../uploads"
if [ -d "$UPLOADS_DIR" ]; then
  echo "Compressing uploads folder..."
  tar -czf "$BACKUP_DIR/uploads-$DATE.tar.gz" -C "$UPLOADS_DIR" .
  echo "Uploads backup saved to: $BACKUP_DIR/uploads-$DATE.tar.gz"
else
  echo "WARNING: Uploads directory not found at $UPLOADS_DIR. Skipping uploads compression."
fi

# 3. Clean up older backups (delete files older than 30 days)
echo "Cleaning up backups older than 30 days..."
find "$BACKUP_DIR" -type f \( -name "db-*.sql" -o -name "uploads-*.tar.gz" \) -mtime +30 -exec rm -f {} \;
echo "Backup cleanup completed."

echo "=== Backup completed successfully ==="
