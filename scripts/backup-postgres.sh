#!/bin/sh
set -eu

: "${DATABASE_URL:?DATABASE_URL must be set}"

database_url="$(printf '%s' "$DATABASE_URL" | sed -E 's/([?&])schema=[^&]*(&|$)/\1/g; s/[?&]$//')"
backup_dir=/backups
timestamp="$(date -u +%Y%m%dT%H%M%SZ)"
backup_file="${backup_dir}/otw-${timestamp}.dump"
temporary_file="${backup_file}.partial"

umask 077
mkdir -p "$backup_dir"

if [ -e "$backup_file" ] || [ -e "$temporary_file" ]; then
  printf 'Backup file already exists: %s\n' "$backup_file" >&2
  exit 1
fi

trap 'rm -f "$temporary_file"' EXIT
trap 'exit 1' HUP INT TERM
pg_dump --format=custom --no-owner --no-acl --file="$temporary_file" --dbname="$database_url"
pg_restore --list "$temporary_file" >/dev/null
mv "$temporary_file" "$backup_file"

printf 'Backup created and validated: %s\n' "$backup_file"
