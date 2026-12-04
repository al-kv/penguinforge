#!/bin/bash
IMG=linux-mastery-sandbox:stable
OUT=~/blue_check_results.txt
> "$OUT"

run() {
  local d="$1"
  local t; t=$(mktemp -d); cp -r "$d" "$t/s"; chmod -R a+rX "$t"
  local out rc
  out=$(sudo docker run --rm --entrypoint bash --user 0 -v "$t/s":/s "$IMG" -c '
    cd /home/sandbox
    [ -f /s/setup.sh ] && bash /s/setup.sh >/dev/null 2>&1
    [ -f /s/break.sh ] && bash /s/break.sh >/dev/null 2>&1
    bash /s/check.sh
    echo "CHECK_EXIT=$?"
  ' 2>&1)
  rc=$(printf '%s\n' "$out" | grep -oE 'CHECK_EXIT=[0-9]+' | tail -1 | cut -d= -f2)
  if [ -z "$rc" ]; then
    echo "BROKEN $d" >> "$OUT"
    printf '%s\n' "$out" | tail -3 >> "$OUT"
  elif [ "$rc" = "0" ]; then
    echo "WARN(проверка_врёт) $d" >> "$OUT"
  else
    echo "OK(не решено) $d" >> "$OUT"
  fi
  rm -rf "$t"
}

for d in backend/scenarios/blue-team/lab/junior/*/ backend/scenarios/blue-team/lab/middle/*/ \
         backend/scenarios/blue-team/lab/senior/*/ backend/scenarios/blue-team/chaos/junior/*/ \
         backend/scenarios/blue-team/chaos/middle/*/ backend/scenarios/blue-team/chaos/senior/*/; do
  [ -d "$d" ] || continue
  meta="$d/metadata.yaml"
  if [ -f "$meta" ] && { grep -Eq 'sandbox_type: *(docker|k8s|terraform|systemd)' "$meta" || grep -Eq 'requires_systemd: *true' "$meta"; }; then
    echo "skip(heavy) $d" >> "$OUT"
    continue
  fi
  run "$d"
done

echo "OK(не решено):  $(grep -c '^OK' "$OUT")"
echo "WARN(врёт):     $(grep -c '^WARN' "$OUT")"
echo "BROKEN:         $(grep -c '^BROKEN' "$OUT")"
echo "skip(heavy):    $(grep -c 'skip(heavy)' "$OUT")"
