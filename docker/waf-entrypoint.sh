#!/bin/sh
set -eu
# Only the WAF logger writes to stdout. Keep Caddy as PID 1 and leave its
# normal operational logs on stderr. Never forward the original match text.
dir=$(mktemp -d)
mkfifo "$dir/events"
awk '
{
  level = "notice"
  if (match($0, /"level":"(info|warn|error|debug)"/))
    level = substr($0,RSTART+9,RLENGTH-10)
  id = "unknown"
  if (match($0, /\[id [^0-9]{0,4}[0-9]+/)) {
    id = substr($0,RSTART,RLENGTH)
    gsub(/[^0-9]/,"",id)
  }
  if (id != "unknown" || level == "warn" || level == "error") {
    print "athar.waf severity=" level " rule_id=" id
    fflush()
  }
}' < "$dir/events" &
exec caddy run --config /etc/caddy/Caddyfile --adapter caddyfile > "$dir/events"
