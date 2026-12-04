#!/bin/bash
# Прогон ЛЁГКИХ сценариев локально в docker. Тяжёлые и без решения — пропускает.
# Оригиналы НЕ трогаем: каждый сценарий копируется во временную папку.
IMG=linux-mastery-sandbox:stable
OUT=~/scenarios_check_results.txt
> "$OUT"

check_dir() {
  local d="$1"
  local meta="$d/metadata.yaml"

  # тяжелый?
  if [ -f "$meta" ]; then
    if grep -Eq 'sandbox_type: *(docker|k8s|terraform|systemd)' "$meta" \
       || grep -Eq 'requires_systemd: *true' "$meta"; then
      echo "skip(heavy)  $d" >> "$OUT"; return
    fi
  fi

  # есть чем решить?
  if [ ! -f "$d/solve.sh" ] && [ ! -f "$d/fix.sh" ]; then
    echo "skip(nosolve) $d" >> "$OUT"; return
  fi

  local t
  t=$(mktemp -d)
  cp -r "$d" "$t/s"

  local cmd="cd /s"
  [ -f "$d/setup.sh" ] && cmd="$cmd && bash setup.sh"
  [ -f "$d/break.sh" ] && cmd="$cmd && bash break.sh"
  if [ -f "$d/solve.sh" ]; then cmd="$cmd && bash solve.sh"; else cmd="$cmd && bash fix.sh"; fi
  cmd="$cmd && bash check.sh"

  if timeout 180 sudo docker run --rm --entrypoint bash --user 0 \
       -v "$t/s":/s "$IMG" -c "$cmd" >/tmp/sc.out 2>&1; then
    echo "PASS $d" >> "$OUT"
  else
    echo "FAIL $d" >> "$OUT"
    tail -3 /tmp/sc.out | sed 's/^/     /' >> "$OUT"
  fi
  rm -rf "$t"
}

for typ in lab chaos; do
  for lvl in junior middle senior; do
    base="backend/scenarios/$typ/$lvl"
    [ -d "$base" ] || continue
    for d in "$base"/*/; do check_dir "$d"; done
  done
done

for kind in lab chaos; do
  for lvl in junior middle senior; do
    base="backend/scenarios/blue-team/$kind/$lvl"
    [ -d "$base" ] || continue
    for d in "$base"/*/; do check_dir "$d"; done
  done
done

# на всякий случай убрать случайно оставшиеся контейнеры от таймаутов
sudo docker ps -aq -f ancestor="$IMG" | xargs -r sudo docker rm -f >/dev/null 2>&1 || true

echo "готово: $OUT"
echo "PASS: $(grep -c '^PASS' "$OUT")"
echo "FAIL: $(grep -c '^FAIL' "$OUT")"
echo "heavy: $(grep -c 'skip(heavy)' "$OUT")"
echo "nosolve: $(grep -c 'skip(nosolve)' "$OUT")"
