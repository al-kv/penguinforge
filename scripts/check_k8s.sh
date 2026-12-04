#!/bin/bash
IMG=linux-mastery-sandbox-cka:stable
OUT=~/k8s_check_results.txt
> "$OUT"

for d in backend/scenarios/lab/senior/k8s_* backend/scenarios/lab/senior/pending_pod_investigation \
         backend/scenarios/chaos/senior/k8s_*; do
  [ -d "$d" ] || continue
  t=$(mktemp -d); cp -r "$d" "$t/s"; chmod -R a+rX "$t"
  sudo docker run --runtime=sysbox-runc -d --name sbxk -v "$t/s":/s "$IMG" >/dev/null
  ready=0
  for i in $(seq 1 120); do
    sudo docker exec sbxk bash -c 'export KUBECONFIG=/home/sandbox/.kube/config; kubectl get nodes 2>/dev/null | grep -q " Ready"' && { ready=1; break; }
    sleep 3
  done
  if [ "$ready" != 1 ]; then
    echo "FAIL(k3s) $d" >> "$OUT"
    sudo docker rm -f sbxk >/dev/null; rm -rf "$t"; continue
  fi
  cmd="cd /home/sandbox"
  [ -f "$d/setup.sh" ] && cmd="$cmd && bash /s/setup.sh"
  [ -f "$d/break.sh" ] && cmd="$cmd && bash /s/break.sh"
  if [ -f "$d/solve.sh" ]; then cmd="$cmd && bash /s/solve.sh"; elif [ -f "$d/fix.sh" ]; then cmd="$cmd && bash /s/fix.sh"; fi
  cmd="$cmd && bash /s/check.sh"
  if timeout 300 sudo docker exec sbxk bash -c "export KUBECONFIG=/home/sandbox/.kube/config; $cmd" >/tmp/k8.out 2>&1; then
    echo "PASS $d" >> "$OUT"
  else
    echo "FAIL $d" >> "$OUT"
    tail -4 /tmp/k8.out | sed 's/^/     /' >> "$OUT"
  fi
  sudo docker rm -f sbxk >/dev/null; rm -rf "$t"
done

echo "готово: $OUT"
echo "PASS: $(grep -c '^PASS' "$OUT")"
echo "FAIL: $(grep -c '^FAIL' "$OUT")"
