#!/usr/bin/env bash
# ТОЛЬКО ОТЧЁТ. Ничего не удаляет.
set -u
# всё, что подходит под шаблон — НЕ удалять (образы песочниц, БД, ingress и т.д.)
PROTECTED='sandbox|postgres|redis|ingress-nginx|cert-manager|local-path|coredns|metrics-server|pause|ai-tutor|generator|quest-generator|app:latest|frontend:20261208|aws-cli|dind|alpine:latest'

echo "=== Диск ==="; df -h / | tail -1
echo; echo "=== Топ /var ==="; sudo du -xh /var --max-depth=1 2>/dev/null | sort -h | tail -6
echo; echo "=== Топ /home ==="; sudo du -xh /home --max-depth=2 2>/dev/null | sort -h | tail -6
echo; echo "=== Journal ==="; sudo journalctl --disk-usage 2>/dev/null

echo; echo "=== Docker-образы ==="
sudo docker images --format '{{.Repository}}:{{.Tag}}' | sort | while read -r img; do
  if echo "$img" | grep -Eq "$PROTECTED"; then printf '  [НЕ ТРОГАТЬ] %s\n' "$img"
  else printf '  [кандидат]   %s\n' "$img"; fi
done

echo; echo "=== k3s: untagged ==="
sudo k3s crictl images | awk 'NR>1 && $2=="<none>"{print "  "$1"  "$4}'

echo; echo "=== k3s: тегированные ==="
sudo k3s crictl images | awk 'NR>1 && $2!="<none>"{printf "  %-45s %-12s %s\n",$1,$2,$4}'

echo; echo "ОТЧЁТ ЗАКОНЧЕН. НИЧЕГО НЕ УДАЛЕНО."
