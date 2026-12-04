#!/bin/bash
IMG=linux-mastery-sandbox-docker:stable
OUT=~/docker_check_results.txt
> "$OUT"

for d in backend/scenarios/lab/middle/docker_* backend/scenarios/lab/senior/docker_* \
         backend/scenarios/chaos/middle/docker_* backend/scenarios/chaos/senior/docker_*; do
  [ -d "$d" ] || continue
  t=$(mktemp -d); cp -r "$d" "$t/s"; chmod -R a+rX "$t"

  sudo docker run --runtime=sysbox-runc -d --name sbxd -v "$t/s":/s "$IMG" >/dev/null
  ready=0
  for i in $(seq 1 60); do
    sudo docker exec sbxd sh -c '[ -f /tmp/.docker-ready ]' 2>/dev/null && { ready=1; break; }
    sleep 2
  done
  if [ "$ready" != 1 ]; then
    echo "FAIL(dockerd) $d" >> "$OUT"
    sudo docker rm -f sbxd >/dev/null; rm -rf "$t"; continue
  fi

  cmd="cd /home/sandbox"
  [ -f "$d/setup.sh" ] && cmd="$cmd && bash /s/setup.sh"
  [ -f "$d/break.sh" ] && cmd="$cmd && bash /s/break.sh"
  if [ -f "$d/solve.sh" ]; then cmd="$cmd && bash /s/solve.sh"; else cmd="$cmd && bash /s/fix.sh"; fi
  cmd="$cmd && bash /s/check.sh"

  if timeout 180 sudo docker exec sbxd bash -c "$cmd" >/tmp/dc.out 2>&1; then
    echo "PASS $d" >> "$OUT"
  else
    echo "FAIL $d" >> "$OUT"
    tail -4 /tmp/dc.out | sed 's/^/     /' >> "$OUT"
  fi

  sudo docker rm -f sbxd >/dev/null
  rm -rf "$t"
done

echo "готово: $OUT"
echo "PASS: $(grep -c '^PASS' "$OUT")"
echo "FAIL: $(grep -c '^FAIL' "$OUT")"
