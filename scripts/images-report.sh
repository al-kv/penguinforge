#!/bin/bash
# ТОЛЬКО ОТЧЁТ. Ничего не удаляет.
NS=linux-mastery

echo "=== 1. Образы, которые используют деплойменты (ТРОГАТЬ НЕЛЬЗЯ) ==="
sudo kubectl get deploy -n "$NS" -o jsonpath='{range .items[*]}{.metadata.name}{"\t"}{.spec.template.spec.containers[0].image}{"\n"}{end}' | sort -u

echo
echo "=== 2. docker: старые linux-mastery-frontend (оставляем 3 свежих) ==="
old_docker=$(sudo docker images --format '{{.Repository}}:{{.Tag}}' | grep '^linux-mastery-frontend:' | sort -r | tail -n +4)
if [ -z "$old_docker" ]; then echo "нет"; else echo "$old_docker"; fi
echo "штук: $(printf '%s\n' "$old_docker" | grep -c . || true)"

echo
echo "=== 3. containerd: старые linux-mastery-app (все, кроме тега latest) ==="
old_app=$(sudo k3s crictl images | awk '$1=="docker.io/library/linux-mastery-app" && $2!="latest" {print $3, $4}')
if [ -z "$old_app" ]; then echo "нет"; else echo "$old_app"; fi
echo "штук: $(printf '%s\n' "$old_app" | grep -c . || true)"

echo
echo "=== 4. containerd: старые linux-mastery-frontend (все, кроме тега из деплоя) ==="
CURF=$(sudo kubectl get deploy frontend -n "$NS" -o jsonpath='{.spec.template.spec.containers[0].image}' | sed 's/.*://')
echo "сохраняем: $CURF"
old_front=$(sudo k3s crictl images | awk -v cur="$CURF" '$1=="docker.io/library/linux-mastery-frontend" && $2!=cur {print $3, $2}')
if [ -z "$old_front" ]; then echo "нет"; else echo "$old_front"; fi
echo "штук: $(printf '%s\n' "$old_front" | grep -c . || true)"

echo
echo "=== 5. Диск ==="
df -h / | tail -1
sudo du -sh /var/lib/rancher/k3s /var/lib/docker 2>/dev/null

echo
echo "Отчёт закончен. НИЧЕГО НЕ УДАЛЕНО."
