#!/usr/bin/env bash
TOPIC=pf-disk-9x4kq7m2
STATE=/tmp/pf_alert.last
MSG=""
NL=$'\n'

[ "$(awk '{print int($1)}' /proc/uptime)" -lt 600 ] && exit 0

BODY=$(curl -s -m 10 https://penguinforge.ru/api/health 2>/dev/null || echo "")
printf '%s' "$BODY" | grep -q '"healthy"' || MSG="${MSG}API health: ${BODY:0:140}${NL}"

BAD=$(sudo kubectl -n linux-mastery get pods \
  -l 'app in (app,worker,ai-tutor,generator,frontend,sandbox-controller,redis,postgres)' \
  --no-headers 2>/dev/null | awk '$2!="1/1" || $3!="Running" {print "  "$1" ("$3", "$2")"}')
[ -n "$BAD" ] && MSG="${MSG}Поды не в порядке:${NL}${BAD}${NL}"

FAILED=$(sudo kubectl -n linux-mastery get jobs --no-headers \
  -o custom-columns='NAME:.metadata.name,FAILED:.status.failed,SUCCEEDED:.status.succeeded' 2>/dev/null \
  | awk '($2+0)>0 && ($3+0)==0 {print "  "$1}')
[ -n "$FAILED" ] && MSG="${MSG}Упавшие job:${NL}${FAILED}${NL}"

[ -z "$MSG" ] && { rm -f "$STATE"; exit 0; }

NOW=$(date +%s); LAST=$(cat "$STATE" 2>/dev/null || echo 0)
if [ $((NOW - LAST)) -ge 1800 ]; then
  wget -q -O- --header="Title: PenguinForge" --header="Priority: high" \
    --post-data="$MSG" "https://ntfy.sh/$TOPIC" >/dev/null
  echo "$NOW" > "$STATE"
fi
exit 0
