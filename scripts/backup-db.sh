#!/usr/bin/env bash
# Backs up the folio_pro database of this Mac to ../folio-db-backups and keeps the last 7 days.
#
#   bash scripts/backup-db.sh             back up now
#   bash scripts/backup-db.sh check       restore the newest backup into a temporary database and count its tables
#   bash scripts/backup-db.sh install     run it every evening at 20:00 (launchd; after sleep it runs at wake-up)
#   bash scripts/backup-db.sh uninstall   stop the evening run (the backups stay)
#
# Old files go only after a new backup was written and read back, so a broken job never deletes the last good one. Each
# success is noted in accounts.backup_runs, which is how Admin > Alerts knows when a backup is missing.
set -euo pipefail
export PATH="/opt/homebrew/opt/postgresql@16/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
export LC_ALL=en_US.UTF-8

readonly KEEP_DAYS=7
readonly LABEL="com.foliopro.db-backup"
readonly PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
readonly script_dir
backup_dir="${FOLIO_BACKUP_DIR:-$(cd "$script_dir/../.." && pwd)/folio-db-backups}"
readonly backup_dir
readonly db_host="localhost" db_port="${POSTGRES_HOST_PORT:-5432}" db_name="folio_pro" db_user="folio_pro"

log() { printf '%s %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$*"; }

# The password comes from the environment or folio-portfolio-api/.env; without one, PostgreSQL must trust this Mac.
use_password() {
  local env_file="$script_dir/../../folio-portfolio-api/.env" value="${POSTGRES_PASSWORD:-}"
  if [ -z "$value" ] && [ -f "$env_file" ]; then
    value="$(sed -n 's/^POSTGRES_PASSWORD=//p' "$env_file" | tail -1 | sed -e 's/^"//' -e 's/"$//')"
  fi
  if [ -n "$value" ]; then export PGPASSWORD="$value"; fi
}

backup() {
  use_password
  mkdir -p "$backup_dir"
  chmod 700 "$backup_dir"
  local file tables size
  file="$backup_dir/folio_pro-$(date +%Y%m%d-%H%M%S).dump"
  partial="$file.partial"
  trap 'rm -f "${partial:-}"' EXIT
  (umask 077 && pg_dump -w -h "$db_host" -p "$db_port" -U "$db_user" -d "$db_name" -Fc -f "$partial")
  tables="$(pg_restore -l "$partial" | grep -c 'TABLE DATA')"
  if [ "$tables" -eq 0 ]; then
    log "The backup holds no tables; nothing was kept or deleted." >&2
    exit 1
  fi
  mv "$partial" "$file"
  size="$(stat -f %z "$file")"
  log "Saved $(basename "$file"): $tables tables, $((size / 1024 / 1024)) MB"
  find "$backup_dir" -maxdepth 1 -type f -name 'folio_pro-*.dump' -mtime "+${KEEP_DAYS}d" -print -delete \
    | while read -r old; do log "Deleted $(basename "$old"), older than $KEEP_DAYS days"; done
  if ! psql -w -q -h "$db_host" -p "$db_port" -U "$db_user" -d "$db_name" -v ON_ERROR_STOP=1 -v size="$size" -v tables="$tables" \
    <<<'insert into accounts.backup_runs (finished_at, size_bytes, table_count) values (now(), :size, :tables);'; then
    log "The backup is fine, but it could not be noted for Admin > Alerts." >&2
  fi
}

# A temporary PostgreSQL of its own, removed at the end: the real database is not touched.
check() {
  local newest port=55439 tables rows
  newest="$(ls -t "$backup_dir"/folio_pro-*.dump 2>/dev/null | head -1)"
  [ -n "$newest" ] || { log "No backup in $backup_dir" >&2; exit 1; }
  # Not local: the clean-up below runs after this function has ended.
  work="$(mktemp -d)"
  trap 'pg_ctl -D "$work/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$work"' EXIT
  initdb -D "$work/data" -U "$db_user" -A trust -E UTF8 >/dev/null
  pg_ctl -D "$work/data" -l "$work/log" -w -o "-p $port -c listen_addresses=127.0.0.1 -c unix_socket_directories=''" start >/dev/null
  createdb -h 127.0.0.1 -p "$port" -U "$db_user" restored
  pg_restore --exit-on-error -h 127.0.0.1 -p "$port" -U "$db_user" -d restored "$newest"
  tables="$(psql -h 127.0.0.1 -p "$port" -U "$db_user" -d restored -Atc \
    "select count(*) from information_schema.tables where table_type = 'BASE TABLE' and table_schema not in ('pg_catalog', 'information_schema')")"
  rows="$(psql -h 127.0.0.1 -p "$port" -U "$db_user" -d restored -Atc 'select count(*) from accounts.accounts')"
  log "$(basename "$newest") restores: $tables tables, $rows accounts"
}

install_job() {
  mkdir -p "$backup_dir" "$(dirname "$PLIST")"
  cat >"$PLIST" <<PLIST_END
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>$LABEL</string>
  <key>ProgramArguments</key><array><string>/bin/bash</string><string>$script_dir/backup-db.sh</string></array>
  <key>StartCalendarInterval</key><dict><key>Hour</key><integer>20</integer><key>Minute</key><integer>0</integer></dict>
  <key>StandardOutPath</key><string>$backup_dir/backup.log</string>
  <key>StandardErrorPath</key><string>$backup_dir/backup.log</string>
</dict></plist>
PLIST_END
  launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
  launchctl bootstrap "gui/$(id -u)" "$PLIST"
  log "Installed: every evening at 20:00, log in $backup_dir/backup.log"
}

uninstall_job() {
  launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
  rm -f "$PLIST"
  log "The evening backup is off. The backups in $backup_dir stay."
}

case "${1:-}" in
  "") backup ;;
  check) check ;;
  install) install_job ;;
  uninstall) uninstall_job ;;
  *) sed -n '2,8p' "$0" >&2; exit 2 ;;
esac
